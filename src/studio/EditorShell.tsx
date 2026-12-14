'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import {
  EyeOff,
  Smartphone,
  Instagram,
  Scissors,
  Store,
  Globe,
  Layers,
} from 'lucide-react';
import { TopBar } from './TopBar';
import { getCachedDomainPlan, primeDomainPanelCache } from './modules/domain-plan-cache';
import { fetchStudioSitePayload } from './engine/studio-site-cache';
import { getPublicRootDomain, resolveCanonicalSiteUrl } from '@/lib/public-url';
import { useEditor } from './engine/EditorContext';
import { StudioLoader } from './StudioLoader';

// Code-split desktop-only, mobile-only, and on-demand modal/sheet shells for fast mobile TBT & LCP
const Canvas = dynamic(() => import('./Canvas').then((m) => ({ default: m.Canvas })), {
  ssr: false,
  loading: () => <StudioLoader className="flex-1 h-full" />,
});

const LeftPanel = dynamic(() => import('./LeftPanel').then((m) => ({ default: m.LeftPanel })), {
  ssr: false,
});

const RightPanel = dynamic(() => import('./RightPanel').then((m) => ({ default: m.RightPanel })), {
  ssr: false,
});

const BottomBar = dynamic(() => import('./BottomBar').then((m) => ({ default: m.BottomBar })), {
  ssr: false,
});

const MobilePreviewPane = dynamic(
  () => import('./MobilePreviewPane').then((m) => ({ default: m.MobilePreviewPane })),
  {
    ssr: false,
    loading: () => <StudioLoader className="flex-1 h-full" />,
  }
);

const MobileStudioRuntime = dynamic(
  () => import('./MobileStudioRuntime').then((m) => ({ default: m.MobileStudioRuntime })),
  { ssr: false }
);

const MobileSectionsSheet = dynamic(
  () => import('./MobileSectionsSheet').then((m) => ({ default: m.MobileSectionsSheet })),
  { ssr: false }
);

const StudioSpotlightTour = dynamic(
  () => import('./StudioSpotlightTour').then((m) => ({ default: m.StudioSpotlightTour })),
  { ssr: false }
);

const PublishModal = dynamic(
  () => import('./publish/PublishModal').then((m) => ({ default: m.PublishModal })),
  { ssr: false }
);

const StudioInfrastructureHub = dynamic(
  () => import('./modules/StudioInfrastructureHub').then((m) => ({ default: m.StudioInfrastructureHub })),
  {
    ssr: false,
    loading: () => (
      <div className="fixed inset-0 z-[100] bg-white flex items-center justify-center">
        <StudioLoader subtitle="Opening Studio module…" className="h-64" />
      </div>
    ),
  }
);

function EditorShellInner() {
  const {
    isPreviewMode,
    service,
    businessName,
    projectId,
    isLeftPanelOpen,
    setIsLeftPanelOpen,
    setLeftPanelTab,
    handlePreviewToggle,
    handleSave,
    handleUndo,
    handleRedo,
    saveToast,
    setSaveToast,
    activeModuleModal,
    setActiveModuleModal,
    activePageSlug,
    blueprint,
  } = useEditor();

  const [liveSiteUrl, setLiveSiteUrl] = useState<string | null>(null);
  const [siteStatus, setSiteStatus] = useState<'draft' | 'live'>('draft');
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);
  const [hasPublishedSnapshot, setHasPublishedSnapshot] = useState(false);
  const initialHydratedRef = React.useRef(false);
  const [sitePlan, setSitePlan] = useState<'free' | 'pro' | undefined>(() => getCachedDomainPlan(projectId));
  const [showMobileSections, setShowMobileSections] = useState(false);
  const [mobileInitialSectionKey, setMobileInitialSectionKey] = useState<string | null>(null);
  const [mobileSectionsInitialTab, setMobileSectionsInitialTab] = useState<'flow' | 'add'>('flow');
  const [mobileSettingsPageSlug, setMobileSettingsPageSlug] = useState<string | null>(null);

  const resolveLiveSiteHref = (opts: {
    subdomain?: string | null;
    customDomain?: string | null;
    domainVerified?: boolean;
    liveUrl?: string | null;
  }): string | null => {
    if (opts.customDomain && opts.domainVerified) {
      return `https://${opts.customDomain}`;
    }
    const canonical = resolveCanonicalSiteUrl({
      subdomain: opts.subdomain,
      customDomain: opts.customDomain,
      domainVerified: opts.domainVerified,
    });
    return canonical || opts.liveUrl || null;
  };

  useEffect(() => {
    let cancelled = false;
    if (!projectId) {
      setLiveSiteUrl(null);
      return;
    }
    fetchStudioSitePayload(projectId)
      .then((data) => {
        if (cancelled) return;
        const site = data?.site || (Array.isArray(data?.sites) ? data.sites[0] : null);
        if (!site) {
          setLiveSiteUrl(null);
          return;
        }
        const resolvedPlan: 'free' | 'pro' = site.plan === 'pro' ? 'pro' : 'free';
        setSitePlan(resolvedPlan);
        primeDomainPanelCache(projectId, {
          plan: resolvedPlan,
          siteId: site.id || projectId,
          customDomain: site.customDomain || null,
          verified: Boolean(site.domainVerified),
        });
        const resolvedStatus: 'draft' | 'live' = site.status === 'live' ? 'live' : 'draft';
        setSiteStatus(resolvedStatus);
        setHasUnpublishedChanges(Boolean(site.hasUnpublishedChanges));
        setHasPublishedSnapshot(Boolean(site.hasPublishedSnapshot));
        initialHydratedRef.current = true;
        if (resolvedStatus === 'live') {
          setLiveSiteUrl(
            resolveLiveSiteHref({
              subdomain: site.subdomain,
              customDomain: site.customDomain,
              domainVerified: site.domainVerified,
              liveUrl: site.liveUrl,
            })
          );
        } else {
          setLiveSiteUrl(null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId]);
  const [showPublish, setShowPublish] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  // Handle deep links from renewal emails, Dashboard alerts, & KoraPay domain callbacks (?tab=payments&domainStatus=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const domainStatus = params.get('domainStatus');
    const domainParam = params.get('domain');

    const validTabs = new Set(['whatsapp', 'services', 'products', 'media', 'socials', 'profile', 'payments']);
    if (tab && validTabs.has(tab)) {
      setActiveModuleModal(tab as any);
    }

    if (domainStatus === 'renewed') {
      setSaveToast(`✓ ${domainParam || 'Your domain'} renewed for +1 year with zero downtime!`);
      setTimeout(() => setSaveToast(null), 5000);
    } else if (domainStatus === 'active' && domainParam) {
      setSaveToast(`✓ ${domainParam} is registered, SSL-secured, and live!`);
      setTimeout(() => setSaveToast(null), 5000);
    } else if (domainStatus === 'provisioning_failed') {
      setSaveToast(`Payment confirmed for ${domainParam || 'your domain'} — open Domain Orders to retry setup.`);
      setTimeout(() => setSaveToast(null), 6000);
    }
  }, [setActiveModuleModal, setSaveToast]);

  // Track <1024px vs >=1024px so mobile NEVER downloads or boots heavyweight desktop GrapesJS
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const syncViewport = () => {
      setIsDesktopViewport(mq.matches);
      if (!mq.matches) {
        setIsLeftPanelOpen(false);
      }
    };
    syncViewport();
    mq.addEventListener('change', syncViewport);
    return () => mq.removeEventListener('change', syncViewport);
  }, [setIsLeftPanelOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOpenSettings = () => setIsRightPanelOpen(true);
    const onMobileSectionSettings = (e: Event) => {
      const detail = (e as CustomEvent<{ sectionKey?: string | null; activePageSlug?: string | null }>).detail;
      setMobileInitialSectionKey(detail?.sectionKey || null);
      setMobileSectionsInitialTab('flow');
      setMobileSettingsPageSlug(detail?.activePageSlug || null);
      setShowMobileSections(true);
    };
    const onOpenInsertSections = () => {
      if (window.innerWidth >= 1024) {
        setIsLeftPanelOpen(true);
        setLeftPanelTab('pages');
      } else {
        setMobileInitialSectionKey(null);
        setMobileSectionsInitialTab('add');
        setMobileSettingsPageSlug(activePageSlug || null);
        setShowMobileSections(true);
      }
    };
    window.addEventListener('cuzmify:open-section-settings', onOpenSettings);
    window.addEventListener('cuzmify:mobile-open-section-settings', onMobileSectionSettings);
    window.addEventListener('cuzmify:open-insert-sections', onOpenInsertSections);
    return () => {
      window.removeEventListener('cuzmify:open-section-settings', onOpenSettings);
      window.removeEventListener('cuzmify:mobile-open-section-settings', onMobileSectionSettings);
      window.removeEventListener('cuzmify:open-insert-sections', onOpenInsertSections);
    };
  }, [activePageSlug, setIsLeftPanelOpen, setLeftPanelTab]);

  // Keyboard shortcuts: Esc (preview), Ctrl/Cmd+S (save), Ctrl/Cmd+Z (undo), Ctrl/Cmd+Y / Cmd+Shift+Z (redo)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isPreviewMode) {
        handlePreviewToggle();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      }

      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (!isInput) {
        const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform);
        const isUndo = (isMac ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey;
        const isRedo = isMac
          ? (e.metaKey && e.shiftKey && e.key.toLowerCase() === 'z') || (e.metaKey && e.key.toLowerCase() === 'y')
          : (e.ctrlKey && e.key.toLowerCase() === 'y') || (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'z');

        if (isUndo) {
          e.preventDefault();
          handleUndo();
        } else if (isRedo) {
          e.preventDefault();
          handleRedo();
        } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && service) {
          const comp = service.getSelectedComponentType();
          if (comp) {
            e.preventDefault();
            const delta = e.shiftKey ? 10 : 2;
            const currentTop = parseInt(service.getSelectedStyle('margin-top') || '0', 10) || 0;
            const currentLeft = parseInt(service.getSelectedStyle('margin-left') || '0', 10) || 0;

            if (e.key === 'ArrowUp') service.updateSelectedStyle('margin-top', `${currentTop - delta}px`);
            else if (e.key === 'ArrowDown') service.updateSelectedStyle('margin-top', `${currentTop + delta}px`);
            else if (e.key === 'ArrowLeft') service.updateSelectedStyle('margin-left', `${currentLeft - delta}px`);
            else if (e.key === 'ArrowRight') service.updateSelectedStyle('margin-left', `${currentLeft + delta}px`);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPreviewMode, handlePreviewToggle, handleSave, handleUndo, handleRedo, service]);

  useEffect(() => {
    if (!service || siteStatus !== 'live') return;
    let armed = false;
    const armTimer = window.setTimeout(() => {
      armed = true;
    }, 900);
    const unsub = service.onBlueprintChange(() => {
      if (armed && initialHydratedRef.current) {
        setHasUnpublishedChanges(true);
      }
    });
    return () => {
      window.clearTimeout(armTimer);
      unsub();
    };
  }, [service, siteStatus]);

  const handlePublish = async (): Promise<string> => {
    setIsPublishing(true);
    const cleanSubdomain = (businessName || 'studio').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 30) || 'studio';
    const publicUrl = `https://${cleanSubdomain}.${getPublicRootDomain()}`;

    if (service) {
      service.saveToLocalStorage(projectId);
      const publishedOk = await service.saveToDatabase(projectId, {
        businessName,
        status: 'live',
        subdomain: cleanSubdomain,
        liveUrl: publicUrl,
      });
      if (!publishedOk) {
        setIsPublishing(false);
        throw new Error('Failed to publish website');
      }
      service.saveToLocalStorage(projectId);
      setSiteStatus('live');
      setHasUnpublishedChanges(false);
      setHasPublishedSnapshot(true);
      setLiveSiteUrl(resolveLiveSiteHref({ subdomain: cleanSubdomain, liveUrl: publicUrl }));
    }

    setIsPublishing(false);
    return publicUrl;
  };

  const handleDiscardDraft = async (): Promise<void> => {
    if (!service || !projectId) return;
    const res = await fetch('/api/sites/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ siteId: projectId, discardDraft: true }),
    });
    if (!res.ok) {
      setSaveToast('Could not restore live version.');
      setTimeout(() => setSaveToast(null), 2600);
      return;
    }
    const data = await res.json();
    if (data?.blueprintData) {
      try {
        const parsed = typeof data.blueprintData === 'string' ? JSON.parse(data.blueprintData) : data.blueprintData;
        service.applyExternalBlueprint(parsed, projectId);
        service.saveToLocalStorage(projectId);
      } catch {}
    }
    setHasUnpublishedChanges(false);
    setSaveToast('✓ Draft discarded — restored your live published site');
    setTimeout(() => setSaveToast(null), 3000);
  };

  return (
    <div
      data-cuzmify-studio="true"
      className="fixed inset-0 flex flex-col h-[100dvh] w-full max-w-[100vw] overflow-hidden overscroll-none bg-[#F1F5F9] text-[#0F172A]"
      suppressHydrationWarning
    >
      {/* Top Bar */}
      {!isPreviewMode && !activeModuleModal && !showPublish && (
        <TopBar
          onPublish={() => setShowPublish(true)}
          isPublishing={isPublishing}
          liveUrl={liveSiteUrl}
          isLive={siteStatus === 'live'}
          hasUnpublishedChanges={hasUnpublishedChanges}
          hasPublishedSnapshot={hasPublishedSnapshot}
          onDiscardDraft={handleDiscardDraft}
          isRightPanelOpen={isRightPanelOpen}
          onToggleRightPanel={() => setIsRightPanelOpen(!isRightPanelOpen)}
        />
      )}

      {/* Main Workspace (kept mounted behind full-screen modals so GrapesJS iframe never suspends on display:none) */}
      <div
        aria-hidden={Boolean(activeModuleModal || showPublish)}
        className={`flex flex-1 overflow-hidden min-h-0 relative ${
          activeModuleModal || showPublish ? 'invisible pointer-events-none' : ''
        }`}
      >
        {/* Desktop Left Sidebar (>=1024px — only mounted & downloaded on desktop viewports) */}
        {isDesktopViewport && !isPreviewMode && isLeftPanelOpen && (
          <div className="hidden lg:flex h-full shrink-0">
            <LeftPanel />
          </div>
        )}

        {/* Viewport-Gated Runtime: Mobile Touch-Safe 60fps Owner Studio (<1024px) vs Desktop Canvas (>=1024px) */}
        {isDesktopViewport ? (
          <div className="hidden lg:flex lg:flex-1 lg:min-w-0 h-full">
            <Canvas />
          </div>
        ) : (
          <>
            <MobilePreviewPane />
            <MobileStudioRuntime />
          </>
        )}

        {/* Desktop Right Design Inspector (>=1024px — only mounted & downloaded on desktop viewports) */}
        {isDesktopViewport && !isPreviewMode && isRightPanelOpen && (
          <div className="hidden lg:flex h-full shrink-0">
            <RightPanel />
          </div>
        )}
      </div>

      {/* Floating Exit Preview Pill */}
      {isPreviewMode && !activeModuleModal && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-4 py-2 rounded-full bg-[#071A24] text-white shadow-2xl border border-white/15 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs font-mono font-bold tracking-wider uppercase">Live Preview</span>
          </div>
          <div className="w-px h-4 bg-white/20" />
          <button
            onClick={handlePreviewToggle}
            className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-all cursor-pointer"
            title="Exit Preview Mode (Esc)"
          >
            <EyeOff className="w-3.5 h-3.5 text-emerald-300" />
            <span>Exit</span>
          </button>
        </div>
      )}

      {/* Floating Toast */}
      {saveToast && (
        <div className="fixed bottom-[94px] lg:bottom-12 right-4 sm:right-6 z-[100005] flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#071A24] text-white shadow-2xl border border-white/15 backdrop-blur-md font-sans text-xs font-semibold max-w-[90vw]">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="truncate">{saveToast}</span>
        </div>
      )}

      {/* Desktop Bottom Status Bar (>=1024px) */}
      {isDesktopViewport && !isPreviewMode && !activeModuleModal && !showPublish && (
        <div className="hidden lg:block">
          <BottomBar />
        </div>
      )}

      {/* Mobile Bottom Thumb Dock (<1024px) — Clean 5-Tab Creator Navigation with safe-area lift above phone gesture bar */}
      {!isPreviewMode && !activeModuleModal && !showPublish && (
        <nav
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 14px)' }}
          className="lg:hidden pt-2 bg-white border-t border-slate-200 px-1.5 flex items-center justify-between gap-0.5 shrink-0 z-[60] shadow-[0_-4px_20px_rgba(15,23,42,0.06)] select-none touch-none overscroll-none"
        >
          <button
            type="button"
            onClick={() => {
              if (activeModuleModal) {
                setActiveModuleModal(null);
              } else {
                handlePreviewToggle();
              }
            }}
            className="flex-1 min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 px-1.5 rounded-xl text-[#0D5771] bg-[#0D5771]/8 font-bold transition-all cursor-pointer"
            title="Open full-screen live mobile preview"
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span className="text-[11px] leading-tight text-center">Preview</span>
          </button>

          {/* Grouped business setup tabs (Photos, Services, WhatsApp) for focused tour spotlight */}
          <div
            data-tour="business-setup"
            className="flex-[3] min-w-0 flex items-center justify-around gap-0.5 py-0.5 rounded-xl"
          >
            <button
              type="button"
              onClick={() => setActiveModuleModal('media')}
              className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl text-slate-600 hover:text-[#0D5771] transition-all cursor-pointer"
            >
              <Instagram className="w-4 h-4 shrink-0 text-pink-600" />
              <span className="text-[10.5px] font-semibold leading-tight text-center">IG &amp; Photos</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModuleModal('services')}
              className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl text-slate-600 hover:text-[#0D5771] transition-all cursor-pointer"
            >
              <Scissors className="w-4 h-4 shrink-0 text-amber-600" />
              <span className="text-[10.5px] font-semibold leading-tight text-center">Services</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModuleModal('profile')}
              className="flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1 px-1 rounded-xl text-slate-600 hover:text-[#0D5771] transition-all cursor-pointer"
            >
              <Store className="w-4 h-4 shrink-0 text-[#0D5771]" />
              <span className="text-[10.5px] font-semibold leading-tight text-center">Brand &amp; WA</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveModuleModal('payments')}
            className="flex-1 min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 px-1.5 rounded-xl text-slate-600 hover:text-[#0D5771] transition-all cursor-pointer"
          >
            <Globe className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="text-[11px] font-semibold leading-tight text-center">Domain</span>
          </button>
        </nav>
      )}

      {/* Floating Mobile Sections Pill (<1024px) */}
      {!isPreviewMode && !activeModuleModal && !showPublish && !showMobileSections && (() => {
        const activeSubPage = activePageSlug
          ? (blueprint?.pages || []).find((p) => p.slug.toLowerCase() === activePageSlug.toLowerCase())
          : null;
        return (
          <button
            type="button"
            data-tour="sections-trigger"
            onClick={() => {
              setMobileInitialSectionKey(null);
              setMobileSectionsInitialTab('flow');
              setShowMobileSections(true);
            }}
            style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 88px)' }}
            className="lg:hidden fixed left-4 z-[55] flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/95 backdrop-blur-md text-[#0F172A] border border-slate-200 shadow-[0_8px_24px_rgba(15,23,42,0.14)] text-xs font-bold active:scale-95 transition-all cursor-pointer"
            aria-label="Open page sections manager"
          >
            <Layers className="w-3.5 h-3.5 text-[#0D5771]" />
            <span>
              {activeSubPage ? `Sections · ${activeSubPage.navLabel || activeSubPage.title}` : 'Sections'}
            </span>
          </button>
        );
      })()}

      {showMobileSections && (
        <MobileSectionsSheet
          isOpen={showMobileSections}
          initialSectionKey={mobileInitialSectionKey}
          initialTab={mobileSectionsInitialTab}
          activePageSlug={mobileSettingsPageSlug}
          onClose={() => {
            setShowMobileSections(false);
            setMobileInitialSectionKey(null);
            setMobileSectionsInitialTab('flow');
            setMobileSettingsPageSlug(null);
          }}
        />
      )}

      <StudioSpotlightTour
        disabled={Boolean(isPreviewMode || activeModuleModal || showPublish || showMobileSections)}
      />

      {/* Full-Screen Studio Infrastructure Hub */}
      {activeModuleModal && (
        <StudioInfrastructureHub
          initialTab={activeModuleModal as any}
          initialPlan={sitePlan}
          onPlanChange={(nextPlan) => setSitePlan(nextPlan)}
          onClose={() => setActiveModuleModal(null)}
        />
      )}

      {/* Publish Modal */}
      {showPublish && (
        <PublishModal
          onClose={() => setShowPublish(false)}
          onPublish={handlePublish}
          isLive={siteStatus === 'live'}
          hasUnpublishedChanges={hasUnpublishedChanges}
          hasPublishedSnapshot={hasPublishedSnapshot}
          onDiscardDraft={async () => {
            await handleDiscardDraft();
            setShowPublish(false);
          }}
        />
      )}
    </div>
  );
}

export function EditorShell({
  initialBusinessName: _initialBusinessName,
  initialTheme: _initialTheme,
  projectId: _projectId,
}: {
  initialBusinessName: string;
  initialTheme: import('@/core/project-schema').ThemeName;
  projectId: string;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <StudioLoader className="h-screen w-screen" />;
  }

  return <EditorShellInner />;
}
