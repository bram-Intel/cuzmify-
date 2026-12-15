'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Undo2,
  Redo2,
  Monitor,
  Tablet,
  Smartphone,
  Eye,
  EyeOff,
  Rocket,
  Save,
  CheckCircle2,
  Loader2,
  MoreHorizontal,
  RotateCcw,
  PanelLeft,
  PanelRight,
  Layers,
  ExternalLink,
  ChevronLeft,
  Compass,
  ChevronDown,
  LayoutGrid,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { useEditor } from './engine/EditorContext';
import { triggerGuidedTourNow } from '@/lib/tour-preferences';
import type { Breakpoint } from './engine/EditorContext';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { CuzmifyLogo } from '@/components/ui/CuzmifyLogo';

const TemplateGalleryModal = dynamic(
  () => import('./TemplateGalleryModal').then((m) => ({ default: m.TemplateGalleryModal })),
  { ssr: false }
);

interface TopBarProps {
  onPublish: () => void;
  isPublishing: boolean;
  liveUrl?: string | null;
  isLive?: boolean;
  hasUnpublishedChanges?: boolean;
  hasPublishedSnapshot?: boolean;
  onDiscardDraft?: () => Promise<void>;
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
}

const BREAKPOINTS: { id: Breakpoint; label: string; widthLabel: string; icon: React.ReactNode }[] = [
  { id: 'desktop', label: 'Desktop', widthLabel: '100%', icon: <Monitor className="w-3.5 h-3.5" /> },
  { id: 'tablet', label: 'Tablet', widthLabel: '768px', icon: <Tablet className="w-3.5 h-3.5" /> },
  { id: 'mobile', label: 'Mobile', widthLabel: '390px', icon: <Smartphone className="w-3.5 h-3.5" /> },
];

function SaveIndicator({ isLive, hasUnpublishedChanges }: { isLive?: boolean; hasUnpublishedChanges?: boolean }) {
  const { saveState } = useEditor();

  if (saveState === 'saving') {
    return (
      <span className="flex items-center gap-1 text-[10px] font-medium text-slate-400">
        <Loader2 className="w-2.5 h-2.5 animate-spin text-[#0D5771]" />
        <span>Saving draft…</span>
      </span>
    );
  }
  if (saveState === 'saved') {
    if (isLive && hasUnpublishedChanges) {
      return (
        <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-600 whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
          <span>Draft saved</span>
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
        <span>{isLive ? 'Live & synced' : 'Draft saved'}</span>
      </span>
    );
  }
  if (saveState === 'unsaved') {
    return (
      <span className="flex items-center gap-1 text-[10px] font-medium text-amber-600">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        <span>Unsaved</span>
      </span>
    );
  }
  if (saveState === 'error') {
    return (
      <span className="flex items-center gap-1 text-[10px] font-medium text-rose-600">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        <span>Save Error</span>
      </span>
    );
  }
  return null;
}

export function TopBar({
  onPublish,
  isPublishing,
  liveUrl,
  isLive = false,
  hasUnpublishedChanges = false,
  hasPublishedSnapshot = false,
  onDiscardDraft,
  isRightPanelOpen = true,
  onToggleRightPanel,
}: TopBarProps) {
  const {
    service,
    projectId,
    theme,
    businessName,
    breakpoint,
    handleDeviceChange,
    canUndo,
    canRedo,
    handleUndo,
    handleRedo,
    handleSave,
    saveState,
    isPreviewMode,
    handlePreviewToggle,
    isLeftPanelOpen,
    setIsLeftPanelOpen,
    setActiveModuleModal,
    activePreset,
  } = useEditor();

  const router = useRouter();
  const { data: session } = useSession();
  const currentUserId = session?.user?.id || session?.user?.email || 'guest';
  const [justSaved, setJustSaved] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isGoingDashboard, setIsGoingDashboard] = useState(false);
  const [isTemplateGalleryOpen, setIsTemplateGalleryOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleDashboardNavigate = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setShowMoreMenu(false);
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (isGoingDashboard) return;
    setIsGoingDashboard(true);
    try {
      service?.saveToLocalStorage(projectId, theme, currentUserId);
    } catch {}
    router.push('/dashboard');
    setTimeout(() => {
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/studio')) {
        window.location.assign('/dashboard');
      }
    }, 2200);
  };

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSaveClick = async () => {
    await handleSave();
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
  };

  const handleResetCanvas = async () => {
    setShowMoreMenu(false);
    if (confirm('Reset this project to a fresh template? This will clear unsaved local drafts.')) {
      try {
        localStorage.clear();
      } catch {}
      window.location.reload();
    }
  };

  return (
    <header
      className="h-14 bg-white border-b border-slate-200 flex items-center justify-between gap-3 px-3 sm:px-4 shrink-0 z-50 select-none"
      suppressHydrationWarning
    >
      {/* ─── LEFT: Panel Toggle + Logo + Project Title (Never Overlaps Center!) ─── */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => setIsLeftPanelOpen(!isLeftPanelOpen)}
          className={`w-8 h-8 rounded-lg hidden lg:flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
            isLeftPanelOpen
              ? 'bg-[#0D5771]/10 text-[#0D5771]'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
          }`}
          title={isLeftPanelOpen ? 'Hide Left Sidebar' : 'Show Left Sidebar'}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <Link
          href="/dashboard"
          onClick={handleDashboardNavigate}
          className="group flex items-center gap-1.5 px-2 py-1 rounded-xl hover:bg-slate-100 text-slate-800 transition-colors shrink-0"
          title="Back to My Dashboard"
        >
          <CuzmifyLogo className="w-7 h-7 shrink-0" />
          <span className="hidden xl:inline-flex items-center gap-0.5 text-xs font-semibold text-slate-600 group-hover:text-[#0D5771]">
            {isGoingDashboard ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin text-[#0D5771]" />
                <span>Opening…</span>
              </>
            ) : (
              <>
                <ChevronLeft className="w-3 h-3 text-slate-400 group-hover:text-[#0D5771]" />
                <span>Dashboard</span>
              </>
            )}
          </span>
        </Link>

        <span className="text-slate-300 text-sm shrink-0">/</span>

        <div className="flex flex-col min-w-0">
          <span className="text-[13px] font-bold text-[#0F172A] truncate max-w-[140px] sm:max-w-[180px] xl:max-w-[220px] leading-tight font-display">
            {businessName || 'My Studio'}
          </span>
          <SaveIndicator isLive={isLive} hasUnpublishedChanges={hasUnpublishedChanges} />
        </div>
      </div>

      {/* ─── CENTER: Desktop Visual Controls (Compact & Balanced) ─── */}
      <div className="hidden lg:flex items-center gap-2 shrink-0">
        {/* Undo / Redo */}
        <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200/80">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className={`w-7 h-7 rounded-md flex items-center justify-center transition-all ${
              canUndo
                ? 'text-slate-700 hover:text-slate-900 hover:bg-white cursor-pointer'
                : 'text-slate-300 cursor-not-allowed'
            }`}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className={`w-7 h-7 rounded-md flex items-center justify-center transition-all ${
              canRedo
                ? 'text-slate-700 hover:text-slate-900 hover:bg-white cursor-pointer'
                : 'text-slate-300 cursor-not-allowed'
            }`}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 1-Tap Lossless Template Gallery Trigger */}
        <button
          type="button"
          data-tour="style-switcher"
          onClick={() => setIsTemplateGalleryOpen(true)}
          title="Browse 12 curated website templates — switches instantly without losing your content"
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/75 border border-slate-200/80 text-xs font-bold text-[#0F172A] transition-all cursor-pointer"
        >
          <span className="flex items-center -space-x-1 shrink-0" aria-hidden="true">
            <span
              className="w-3 h-3 rounded-full border border-black/15"
              style={{ backgroundColor: activePreset.swatches[0] }}
            />
            <span
              className="w-3 h-3 rounded-full border border-white"
              style={{ backgroundColor: activePreset.swatches[3] }}
            />
          </span>
          <span className="max-w-[130px] truncate">{activePreset.shortName}</span>
          <span className="px-1.5 py-0.5 rounded-md bg-white text-[#0D5771] text-[10px] font-mono font-bold border border-slate-200/70 inline-flex items-center gap-1">
            <LayoutGrid className="w-2.5 h-2.5" />
            <span>Templates</span>
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>

        {/* Compact Icon Viewport Switcher */}
        <div className="flex items-center gap-0.5 bg-slate-100 p-1 rounded-xl border border-slate-200/80">
          {BREAKPOINTS.map((bp) => {
            const isActive = breakpoint === bp.id;
            return (
              <button
                key={bp.id}
                type="button"
                onClick={() => handleDeviceChange(bp.id)}
                title={`${bp.label} View (${bp.widthLabel})`}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                  isActive ? 'bg-white text-[#0D5771] shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {bp.icon}
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── RIGHT: View Live, Save, Preview & Publish ─── */}
      <div className="flex items-center gap-1.5 shrink-0">
        {liveUrl && (
          <a
            href={liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden lg:flex px-3 py-1.5 rounded-xl text-xs font-semibold items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-all cursor-pointer whitespace-nowrap"
            title="Open your live published website in a new tab"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>View Live</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}

        <button
          type="button"
          onClick={handleSaveClick}
          disabled={saveState === 'saving'}
          className={`p-2 xl:px-2.5 xl:py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
            justSaved ? 'text-emerald-700 bg-emerald-50' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
          title="Save changes (Ctrl+S)"
        >
          {justSaved ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Save className="w-4 h-4 text-slate-500" />}
          <span className="hidden xl:inline">{justSaved ? 'Saved' : 'Save'}</span>
        </button>

        <button
          type="button"
          onClick={handlePreviewToggle}
          className={`hidden lg:flex p-2 xl:px-2.5 xl:py-1.5 rounded-xl text-xs font-semibold items-center gap-1.5 transition-colors cursor-pointer ${
            isPreviewMode ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
          title="Full-screen preview"
        >
          {isPreviewMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4 text-slate-500" />}
          <span className="hidden xl:inline">Preview</span>
        </button>

        <button
          type="button"
          data-tour="publish-btn"
          onClick={onPublish}
          disabled={isPublishing}
          className={`relative px-3.5 sm:px-4 py-1.5 rounded-full lg:rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap ${
            isLive && hasUnpublishedChanges
              ? 'bg-[#0D5771] hover:bg-[#083D50] text-white ring-2 ring-amber-400/70'
              : isLive
                ? 'bg-slate-900 hover:bg-slate-800 text-white'
                : 'bg-[#0D5771] hover:bg-[#083D50] text-white'
          }`}
          title={
            isLive && hasUnpublishedChanges
              ? 'You have unpublished draft changes — click to push them to your live site'
              : isLive
                ? 'Your live site is up to date — click to share or republish'
                : 'Publish your website live'
          }
        >
          {isPublishing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : isLive && hasUnpublishedChanges ? (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
          ) : (
            <Rocket className="w-3.5 h-3.5 text-emerald-300" />
          )}
          <span>
            {isLive && hasUnpublishedChanges
              ? 'Publish Updates'
              : isLive
                ? 'Published'
                : 'Publish'}
          </span>
        </button>

        {onToggleRightPanel && (
          <button
            type="button"
            onClick={onToggleRightPanel}
            className={`w-8 h-8 rounded-lg hidden lg:flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isRightPanelOpen
                ? 'bg-[#0D5771]/10 text-[#0D5771]'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
            title={isRightPanelOpen ? 'Hide Right Inspector' : 'Show Right Inspector'}
          >
            <PanelRight className="w-4 h-4" />
          </button>
        )}

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setShowMoreMenu(!showMoreMenu)}
            className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
            title="More Options"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {showMoreMenu && (
            <div className="absolute right-0 top-10 w-52 bg-white border border-slate-200 rounded-2xl shadow-xl py-1.5 z-50">
              <button
                type="button"
                onClick={() => {
                  setShowMoreMenu(false);
                  triggerGuidedTourNow(session?.user?.email || session?.user?.id);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-[#0D5771] hover:bg-slate-50 transition-colors text-left cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-[#0D5771]" />
                <span>Replay Guided Tour</span>
              </button>

              <div className="h-px bg-slate-100 my-1" />

              <Link
                href="/dashboard"
                onClick={handleDashboardNavigate}
                className="flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                {isGoingDashboard ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0D5771]" />
                ) : (
                  <Layers className="w-3.5 h-3.5 text-[#0D5771]" />
                )}
                <span>{isGoingDashboard ? 'Opening Dashboard…' : 'My Dashboard'}</span>
              </Link>

              <div className="h-px bg-slate-100 my-1" />

              {isLive && hasUnpublishedChanges && hasPublishedSnapshot && onDiscardDraft && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      if (confirm('Discard your unpublished draft changes and restore your currently live website?')) {
                        void onDiscardDraft();
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 transition-colors text-left cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                    <span>Discard Draft (Revert to Live)</span>
                  </button>
                  <div className="h-px bg-slate-100 my-1" />
                </>
              )}

              <button
                type="button"
                onClick={handleResetCanvas}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-rose-500" />
                <span>Reset Local Draft</span>
              </button>
            </div>
          )}
        </div>
      </div>
      {isTemplateGalleryOpen && (
        <TemplateGalleryModal
          isOpen={isTemplateGalleryOpen}
          onClose={() => setIsTemplateGalleryOpen(false)}
        />
      )}
    </header>
  );
}
