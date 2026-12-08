'use client';

import React, { useEffect, useRef, useCallback, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useEditor } from './engine/EditorContext';
import { EditorService } from './engine/EditorService';
import { Lock, RefreshCw, Instagram, Scissors, Phone, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { RESPONSIVE_CORE_CSS } from '@/core/responsive-core';
import { attachStudioRuntime } from './engine/studio-runtime';
import { StudioLoader } from './StudioLoader';

export function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    setService,
    setSaveState,
    setCanUndo,
    setCanRedo,
    setSelectedComponent,
    setActiveModuleModal,
    blueprint,
    isHydratingSite,
    setIsHydratingSite,
    isRefreshing,
    handleRefreshSite,
    projectId,
    businessName,
    setBusinessName,
    theme,
    setTheme,
    breakpoint,
  } = useEditor();

  const { data: session } = useSession();
  const currentUserId = session?.user?.id || session?.user?.email || 'guest';

  const cleanupRef = useRef<(() => void) | null>(null);
  const themeRef = useRef(theme);
  const businessNameRef = useRef(businessName);
  const userIdRef = useRef(currentUserId);
  const [isCanvasLoading, setIsCanvasLoading] = useState(true);
  const [checklistCollapsed, setChecklistCollapsed] = useState(false);

  const mediaCount = blueprint?.mediaVault?.length || 0;
  const serviceCount = blueprint?.modules?.services?.items?.length || 0;
  const hasWhatsapp = Boolean(blueprint?.modules?.whatsapp?.phoneNumber?.trim());
  const doneSteps = (mediaCount > 0 ? 1 : 0) + (serviceCount > 0 ? 1 : 0) + (hasWhatsapp ? 1 : 0);
  const allReady = doneSteps === 3;

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    businessNameRef.current = businessName;
  }, [businessName]);

  useEffect(() => {
    userIdRef.current = currentUserId;
  }, [currentUserId]);

  const cleanSlug = (businessName || 'studio').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 28) || 'studio';
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  const domain = rootDomain ? `${cleanSlug}.${rootDomain}` : `cuzmify.vercel.app/s/${cleanSlug}`;

  const initEditor = useCallback(async () => {
    if (!containerRef.current) return;

    const grapesjs = (await import('grapesjs')).default;

    const editor = grapesjs.init({
      container: containerRef.current,
      fromElement: false,
      height: '100%',
      width: 'auto',
      storageManager: false,
      avoidInlineStyle: false,
      keepUnusedStyles: true,
      panels: { defaults: [] },
      deviceManager: {
        devices: [
          { id: 'desktop', name: 'Desktop', width: '' },
          { id: 'tablet', name: 'Tablet', width: '768px', widthMedia: '992px' },
          { id: 'mobile', name: 'Mobile', width: '390px', widthMedia: '480px' },
        ],
      },
      canvas: {
        styles: [
          'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=DM+Sans:wght@400;500;700&family=Inter:wght@400;500;600;700&family=Outfit:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Syne:wght@600;700;800&display=swap',
        ],
      },
    });

    // Inject base reset stylesheet and attach keyboard shortcuts into iframe canvas
    editor.on('load', () => {
      const doc = editor.Canvas.getDocument();
      if (doc) {
        let style = doc.getElementById('cuzmify-base-css');
        if (!style) {
          style = doc.createElement('style');
          style.id = 'cuzmify-base-css';
          doc.head.appendChild(style);
        }
        style.innerHTML = RESPONSIVE_CORE_CSS;

        const handleCanvasKey = (e: KeyboardEvent) => {
          const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform);
          const isUndo = (isMac ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey;
          const isRedo = (isMac ? (e.metaKey && e.shiftKey && e.key.toLowerCase() === 'z') || (e.metaKey && e.key.toLowerCase() === 'y') : (e.ctrlKey && e.key.toLowerCase() === 'y') || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'z'));

          if (isUndo) {
            e.preventDefault();
            service.undo();
            return;
          } else if (isRedo) {
            e.preventDefault();
            service.redo();
            return;
          }

          // Keyboard Arrow Nudging when element is selected and not editing inline text
          const activeEl = doc.activeElement as HTMLElement | null;
          const isTyping = activeEl && (activeEl.isContentEditable || activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');

          if (!isTyping && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
            const selected = editor.getSelected() as any;
            if (selected) {
              e.preventDefault();
              const delta = e.shiftKey ? 10 : 2;
              const currentTop = parseInt(service.getSelectedStyle('margin-top') || '0', 10) || 0;
              const currentLeft = parseInt(service.getSelectedStyle('margin-left') || '0', 10) || 0;

              if (e.key === 'ArrowUp') {
                service.updateSelectedStyle('margin-top', `${currentTop - delta}px`);
              } else if (e.key === 'ArrowDown') {
                service.updateSelectedStyle('margin-top', `${currentTop + delta}px`);
              } else if (e.key === 'ArrowLeft') {
                service.updateSelectedStyle('margin-left', `${currentLeft - delta}px`);
              } else if (e.key === 'ArrowRight') {
                service.updateSelectedStyle('margin-left', `${currentLeft + delta}px`);
              }
            }
          }
        };
        doc.addEventListener('keydown', handleCanvasKey);
      }
    });

    const service = new EditorService(editor, businessNameRef.current);

    // Override legacy GrapesJS asset manager to open Cuzmify's sleek Media Vault
    (editor.Commands as any).add('open-assets', {
      run() {
        setActiveModuleModal('media');
      },
    });

    editor.on('asset:select', (asset: any) => {
      const src = typeof asset === 'string' ? asset : (asset.get?.('src') || asset.src);
      if (src) {
        service.applyImageToSelected(src);
        service.addMediaAsset({
          url: src,
          name: asset.get?.('name') || 'Uploaded Media',
          type: 'gallery',
          source: 'upload',
        });
      }
      editor.Modal?.close();
    });

    editor.on('asset:custom', () => {
      setActiveModuleModal('media');
    });

    // Attach shared hydration, autosave & cloud sync lifecycle
    const cleanupRuntime = attachStudioRuntime(service, {
      projectId,
      userIdRef,
      businessNameRef,
      themeRef,
      isHeadless: false,
      setService,
      setSaveState,
      setCanUndo,
      setCanRedo,
      setBusinessName,
      setTheme,
      setIsHydratingSite,
      onFinishLoading: () => setIsCanvasLoading(false),
    });

    const unsubSel = service.onSelectionChange((type) => {
      const traits = service.getSelectedComponentTraits();
      setSelectedComponent({ type, traits });
    });

    if (typeof window !== 'undefined') {
      (window as any).__cuzmifyService = service;
      (window as any).__cuzmifyEditor = editor;
    }

    cleanupRef.current = () => {
      unsubSel();
      cleanupRuntime();
    };
  }, [projectId, setService, setSaveState, setCanUndo, setCanRedo, setSelectedComponent, setIsHydratingSite, setTheme]);

  useEffect(() => {
    initEditor();
    return () => {
      cleanupRef.current?.();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isMobile = breakpoint === 'mobile';
  const isTablet = breakpoint === 'tablet';

  return (
    <div className="relative flex-1 h-full bg-[#F1F5F9] overflow-hidden p-2 sm:p-4 flex flex-col items-center justify-center gap-2.5 min-w-0">
      {/* Desktop Quick Website Setup Checklist (matches Mobile, auto-hides once 3/3 ready) */}
      {!isHydratingSite && blueprint && !allReady && (
        <div className="w-full max-w-[1280px] rounded-2xl bg-white border border-[#E2E8F0] shadow-2xs px-3.5 py-2.5 shrink-0">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setChecklistCollapsed(!checklistCollapsed)}
              className="flex items-center gap-2 cursor-pointer"
            >
              <span className="text-xs font-extrabold text-[#0F172A] font-display">
                Quick Website Setup
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#0D5771]/10 text-[#0D5771] text-[10px] font-mono font-bold">
                {doneSteps}/3 ready
              </span>
              {checklistCollapsed ? (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>

            {!checklistCollapsed && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveModuleModal('media')}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    mediaCount > 0
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <Instagram className="w-3.5 h-3.5 text-pink-600" />
                  <span>{mediaCount > 0 ? `${mediaCount} Photos` : 'Add Photos'}</span>
                  {mediaCount > 0 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModuleModal('services')}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    serviceCount > 0
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <Scissors className="w-3.5 h-3.5 text-amber-600" />
                  <span>{serviceCount > 0 ? `${serviceCount} Packages` : 'Add Rates'}</span>
                  {serviceCount > 0 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModuleModal('whatsapp')}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    hasWhatsapp
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{hasWhatsapp ? 'WA Linked' : 'Connect WhatsApp'}</span>
                  {hasWhatsapp && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Window Container for Pristine UX */}
      <div
        data-tour="live-canvas"
        className="w-full max-w-[1280px] flex-1 min-h-0 bg-[#FFFFFF] rounded-2xl border border-[#E2E8F0] shadow-[0_20px_60px_rgba(13,87,113,0.08)] flex flex-col overflow-hidden transition-all duration-200 relative"
      >
        {/* Browser Top Bar Decorator */}
        <div className="h-8 bg-[#F8FAFC] border-b border-[#E2E8F0] px-4 flex items-center justify-between shrink-0 font-mono text-[10px]">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
          </div>

          <div className="flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#FFFFFF] border border-[#E2E8F0] text-[#64748B]">
            <Lock className="w-3 h-3 text-emerald-600" />
            <span>https://{domain}</span>
          </div>

          <div className="flex items-center gap-2">
            {breakpoint !== 'desktop' && (
              <span className="text-[#94A3B8] font-bold text-[9px] uppercase tracking-wider hidden sm:inline">
                {breakpoint === 'mobile' ? '390px' : '768px'}
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleRefreshSite()}
              disabled={isRefreshing}
              title="Refresh canvas with latest Mobile or MCP changes"
              className="px-2.5 py-0.5 rounded-lg bg-[#FFFFFF] hover:bg-[#0D5771]/8 text-[#0D5771] border border-[#E2E8F0] hover:border-[#0D5771]/35 font-sans font-bold text-[10px] flex items-center gap-1 transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Syncing…' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Canvas Target */}
        <div className="flex-1 relative overflow-hidden bg-[#FFFFFF]">
          {isCanvasLoading && (
            <StudioLoader className="absolute inset-0 z-40" />
          )}
          <div ref={containerRef} className="w-full h-full" />
        </div>
      </div>
    </div>
  );
}
