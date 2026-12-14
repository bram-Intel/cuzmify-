'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useEditor } from './engine/EditorContext';
import { EditorService } from './engine/EditorService';
import { Lock, RefreshCw, Instagram, Scissors, Phone, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { attachStudioRuntime } from './engine/studio-runtime';
import { getPublicRootDomain } from '@/lib/public-url';
import { StudioLoader } from './StudioLoader';
import { ReactBlockCanvas } from './ReactBlockCanvas';
import { StudioPowerUpStrip } from './StudioPowerUpStrip';

/**
 * PHASE 2 — DESKTOP REACT BLOCK CANVAS SHELL
 *
 * Boots the zero-GrapesJS headless EditorService in 0ms and renders the canonical
 * `<ReactBlockCanvas />` (powered directly by `BlueprintSiteRenderer`) inside the
 * Desktop browser preview frame with 100% WYSIWYG parity to live `/s/[domain]` sites.
 */
export function Canvas() {
  const {
    setService,
    setSaveState,
    setCanUndo,
    setCanRedo,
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
  } = useEditor();

  const { data: session } = useSession();
  const currentUserId = session?.user?.id || session?.user?.email || 'guest';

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
  const domain = `${cleanSlug}.${getPublicRootDomain()}`;

  useEffect(() => {
    const service = new EditorService(null, businessNameRef.current);

    const cleanupRuntime = attachStudioRuntime(service, {
      projectId,
      userIdRef,
      businessNameRef,
      themeRef,
      isHeadless: true,
      setService,
      setSaveState,
      setCanUndo,
      setCanRedo,
      setBusinessName,
      setTheme,
      setIsHydratingSite,
      onFinishLoading: () => setIsCanvasLoading(false),
    });

    if (typeof window !== 'undefined') {
      (window as any).__cuzmifyService = service;
    }

    return () => {
      cleanupRuntime();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  return (
    <div className="relative flex-1 h-full bg-[#F1F5F9] overflow-hidden p-2 sm:p-4 flex flex-col items-center justify-center gap-2.5 min-w-0">
      {/* Desktop Quick Website Setup Checklist (auto-graduates to 1-tap section suggestions once 3/3 ready) */}
      {!isHydratingSite && blueprint && allReady && <StudioPowerUpStrip />}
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

      {/* Floating Browser Window Frame */}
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

          <button
            type="button"
            onClick={() => void handleRefreshSite()}
            disabled={isRefreshing || isHydratingSite}
            title="Fetch latest changes from cloud (e.g. external ChatGPT / Claude MCP edits)"
            className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white hover:bg-slate-100 border border-[#E2E8F0] text-[#0D5771] font-semibold transition-all disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>{isRefreshing ? 'Syncing' : 'Refresh'}</span>
          </button>
        </div>

        {/* Native React Block Canvas */}
        <div className="flex-1 w-full h-full min-h-0 relative flex flex-col overflow-hidden">
          <ReactBlockCanvas />

          {(isCanvasLoading || isHydratingSite) && (
            <StudioLoader className="absolute inset-0 z-50 bg-white/95 backdrop-blur-xs" />
          )}
        </div>
      </div>
    </div>
  );
}
