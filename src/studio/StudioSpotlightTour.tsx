'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  X,
  Check,
  Palette,
  MousePointerClick,
  Store,
  Layers,
  Rocket,
} from 'lucide-react';
import { CuzmifyAiIcon } from '@/components/ui/CuzmifyLogo';
import { useSession } from 'next-auth/react';
import { useEditor } from './engine/EditorContext';
import {
  isGuidedTourEnabled,
  markGuidedTourCompleted,
  START_TOUR_EVENT,
} from '@/lib/tour-preferences';

interface TourStep {
  id: string;
  selector: string;
  badge: string;
  title: string;
  mobileBody: string;
  desktopBody: string;
  icon: React.ReactNode;
  onEnterDesktop?: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleTarget(selector: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const el of nodes) {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width > 4 && rect.height > 4) {
      return el;
    }
  }
  return null;
}

export function StudioSpotlightTour({ disabled = false }: { disabled?: boolean }) {
  const { data: session, status: sessionStatus } = useSession();
  const userKey = session?.user?.email || session?.user?.id || 'default';
  const {
    isHydratingSite,
    setIsLeftPanelOpen,
    setLeftPanelTab,
  } = useEditor();

  const [isOpen, setIsOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 1200, h: 800 });

  const isMobile = viewport.w < 1024;

  const steps: TourStep[] = React.useMemo(
    () => [
      {
        id: 'style',
        selector: '[data-tour="style-switcher"]',
        badge: 'Step 1 of 6 • Website Style',
        title: 'Switch Your Look in 1 Tap',
        mobileBody:
          'Tap Editorial, Noir, or Modern anytime to change your whole website design. Your photos, prices, and words stay safe.',
        desktopBody:
          'Click Editorial, Noir, or Modern anytime to switch your entire website layout. All your photos, services, and text carry over automatically.',
        icon: <Palette className="w-4 h-4 text-sky-400" />,
      },
      {
        id: 'canvas',
        selector: '[data-tour="live-canvas"]',
        badge: 'Step 2 of 6 • Direct Editing',
        title: 'Tap Anything on Your Page to Edit',
        mobileBody:
          'This is your live website. Double-tap any headline to rewrite it, or tap any photo to replace it from your phone.',
        desktopBody:
          'This is your live page. Click any text to rewrite it directly, or click any photo or button to customize it in the inspector.',
        icon: <MousePointerClick className="w-4 h-4 text-emerald-400" />,
      },
      {
        id: 'business',
        selector: '[data-tour="business-setup"]',
        badge: 'Step 3 of 6 • Your Business Info',
        title: 'Add Photos, Prices & WhatsApp',
        mobileBody:
          'Tap IG & Photos to upload or sync images, Services to set your prices, and Brand & WA to connect your WhatsApp booking number.',
        desktopBody:
          'Open the Business tab to import Instagram photos, set up your service packages & rates, and link your WhatsApp number.',
        icon: <Store className="w-4 h-4 text-amber-400" />,
        onEnterDesktop: () => {
          setIsLeftPanelOpen(true);
          setLeftPanelTab('modules');
        },
      },
      {
        id: 'sections',
        selector: '[data-tour="sections-trigger"]',
        badge: 'Step 4 of 6 • Page Sections',
        title: 'Add Reviews, FAQs, or a Shop',
        mobileBody:
          'Tap Sections to reorder your page, hide parts you do not need, or insert Client Reviews, FAQs, and a Products Shop.',
        desktopBody:
          'Use Sections to drag blocks up or down, hide sections you do not need, or insert Client Reviews, FAQs, and a Products Shop.',
        icon: <Layers className="w-4 h-4 text-indigo-400" />,
        onEnterDesktop: () => {
          setIsLeftPanelOpen(true);
          setLeftPanelTab('pages');
        },
      },
      {
        id: 'ai',
        selector: '[data-tour="ai-trigger"]',
        badge: 'Step 5 of 6 • AI Assistant',
        title: 'Just Tell AI What You Want',
        mobileBody:
          'Not sure how to style something? Tap AI and type plain English — like "make my colors warm luxury gold" or "rewrite my headline".',
        desktopBody:
          'Not sure how to design something? Open AI and type plain English — like "make my colors warm gold" or "add a bridal package".',
        icon: <CuzmifyAiIcon className="w-4 h-4 text-sky-400" />,
        onEnterDesktop: () => {
          setIsLeftPanelOpen(true);
          setLeftPanelTab('add');
        },
      },
      {
        id: 'publish',
        selector: '[data-tour="publish-btn"]',
        badge: 'Step 6 of 6 • Go Live',
        title: 'Publish & Share Your Link',
        mobileBody:
          'When everything looks good, tap Publish to put your .cuzmify.com website live and paste it into your Instagram or WhatsApp bio.',
        desktopBody:
          'When everything looks right, click Publish to make your .cuzmify.com website live and share it with clients.',
        icon: <Rocket className="w-4 h-4 text-emerald-400" />,
      },
    ],
    [setIsLeftPanelOpen, setLeftPanelTab]
  );

  const measureCurrentStep = useCallback(
    (index: number) => {
      if (typeof window === 'undefined') return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setViewport({ w: vw, h: vh });

      const step = steps[index];
      if (!step) return;

      const el = findVisibleTarget(step.selector);
      if (!el) {
        setRect(null);
        return;
      }

      const r = el.getBoundingClientRect();
      const isCanvasStep = step.id === 'canvas';
      const padX = isCanvasStep ? 6 : 4;
      const padY = isCanvasStep ? 6 : 3;
      // Only reserve bottom dock clearance when framing the tall live canvas on mobile;
      // targets inside the bottom dock itself must capture their full vertical height.
      const bottomSafeMargin = isCanvasStep && vw < 1024 ? 76 : 4;
      const topSafeMargin = 4;

      const clampedTop = Math.max(topSafeMargin, r.top - padY);
      const clampedLeft = Math.max(6, r.left - padX);
      const clampedBottom = Math.min(r.bottom + padY, vh - bottomSafeMargin);
      const clampedRight = Math.min(r.right + padX, vw - 6);

      setRect({
        top: clampedTop,
        left: clampedLeft,
        width: Math.max(32, clampedRight - clampedLeft),
        height: Math.max(32, clampedBottom - clampedTop),
      });
    },
    [steps]
  );

  // Auto-open once for new users (or when ?tour=1 / Settings toggle is enabled).
  // Wait for NextAuth session hydration so we evaluate the signed-in user's own preference key.
  useEffect(() => {
    if (disabled || isHydratingSite || sessionStatus === 'loading' || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const forcedByUrl = params.get('tour') === '1';

    if (!forcedByUrl && !isGuidedTourEnabled(userKey)) {
      return;
    }

    const timer = window.setTimeout(() => {
      setStepIdx(0);
      setIsOpen(true);
      if (forcedByUrl) {
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete('tour');
          window.history.replaceState({}, '', url.toString());
        } catch {
          // ignore
        }
      }
    }, 550);

    return () => window.clearTimeout(timer);
  }, [disabled, isHydratingSite, sessionStatus, userKey]);

  // Listen for manual "Replay Guided Tour" trigger from TopBar menu
  useEffect(() => {
    const handleStart = () => {
      setStepIdx(0);
      setIsOpen(true);
    };
    window.addEventListener(START_TOUR_EVENT, handleStart);
    return () => window.removeEventListener(START_TOUR_EVENT, handleStart);
  }, []);

  // Run desktop sidebar tab auto-reveal & measure target whenever step changes
  useEffect(() => {
    if (!isOpen) return;
    const step = steps[stepIdx];
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && step?.onEnterDesktop) {
      step.onEnterDesktop();
    }

    const raf1 = window.requestAnimationFrame(() => measureCurrentStep(stepIdx));
    const timer = window.setTimeout(() => measureCurrentStep(stepIdx), 140);

    const handleResize = () => measureCurrentStep(stepIdx);
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleResize, true);
    window.visualViewport?.addEventListener('resize', handleResize);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleResize, true);
      window.visualViewport?.removeEventListener('resize', handleResize);
    };
  }, [isOpen, stepIdx, steps, measureCurrentStep]);

  const finishTour = useCallback(() => {
    markGuidedTourCompleted(userKey);
    setIsOpen(false);
  }, [userKey]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        finishTour();
      } else if (e.key === 'ArrowRight') {
        if (stepIdx < steps.length - 1) setStepIdx((s) => s + 1);
        else finishTour();
      } else if (e.key === 'ArrowLeft' && stepIdx > 0) {
        setStepIdx((s) => s - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, stepIdx, steps.length, finishTour]);

  if (!isOpen || disabled) return null;

  const currentStep = steps[stepIdx];
  const isLast = stepIdx === steps.length - 1;

  // Compute smart card coordinates so it never covers the highlighted button or overflows Mobile/Desktop screens
  const computeCardStyle = (): React.CSSProperties => {
    if (isMobile) {
      const base: React.CSSProperties = {
        position: 'fixed',
        left: 12,
        right: 12,
        maxWidth: 420,
        margin: '0 auto',
      };
      if (!rect) {
        return { ...base, bottom: 84 };
      }
      // Large canvas step: dock neatly near bottom above dock so user sees live preview glowing above
      if (rect.height > viewport.h * 0.42) {
        return { ...base, bottom: 84 };
      }
      const centerY = rect.top + rect.height / 2;
      if (centerY > viewport.h * 0.52) {
        // Target is near bottom (bottom dock or floating Sections pill) -> place card ABOVE target
        const bottomOffset = Math.max(88, viewport.h - rect.top + 14);
        return { ...base, bottom: Math.min(bottomOffset, viewport.h - 230) };
      }
      // Target is near top (Style switcher, AI button, Publish button) -> place card BELOW target
      return { ...base, top: Math.min(rect.top + rect.height + 14, viewport.h - 250) };
    }

    // Desktop (>= 1024px)
    const cardWidth = 360;
    if (!rect) {
      return {
        position: 'fixed',
        top: '50%',
        left: '50%',
        width: cardWidth,
        transform: 'translate(-50%, -50%)',
      };
    }

    // Large center canvas step -> float cleanly in bottom-center of canvas
    if (rect.width > viewport.w * 0.45 && rect.height > viewport.h * 0.45) {
      return {
        position: 'fixed',
        bottom: 48,
        left: Math.max(24, rect.left + rect.width / 2 - cardWidth / 2),
        width: cardWidth,
      };
    }

    // Left sidebar targets -> place card to the RIGHT of the sidebar so sidebar content stays visible
    if (rect.left < 310 && rect.top > 52) {
      return {
        position: 'fixed',
        top: Math.min(Math.max(68, rect.top - 8), viewport.h - 260),
        left: Math.min(312, viewport.w - cardWidth - 20),
        width: cardWidth,
      };
    }

    // TopBar targets -> place card cleanly below target, clamped inside right edge
    const idealLeft = rect.left + rect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.min(Math.max(16, idealLeft), viewport.w - cardWidth - 16);
    const belowTop = rect.top + rect.height + 14;
    return {
      position: 'fixed',
      top: Math.min(belowTop, viewport.h - 260),
      left: clampedLeft,
      width: cardWidth,
    };
  };

  return (
    <div
      className="fixed inset-0 z-[100020] pointer-events-auto select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Cuzmify Studio Guided Walkthrough"
    >
      {/* Dimmed backdrop when no target rect is measured yet */}
      {!rect && <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1.5px]" onClick={finishTour} />}

      {/* Spotlight Cutout Ring */}
      {rect && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            borderRadius: 16,
            boxShadow:
              '0 0 0 9999px rgba(2, 6, 23, 0.62), 0 0 0 2.5px #38BDF8, 0 0 32px rgba(56, 189, 248, 0.45)',
            transition: 'all 260ms cubic-bezier(0.22, 1, 0.36, 1)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Click-outside catcher (allows skipping if user taps dark area, while keeping card interactive) */}
      <div className="fixed inset-0" onClick={() => {}} />

      {/* Floating Coach Card */}
      <div
        style={computeCardStyle()}
        className="z-[100021] rounded-3xl bg-[#071A24] text-white border border-sky-400/30 shadow-[0_24px_60px_rgba(2,6,23,0.65)] p-5 space-y-3.5 transition-all duration-200"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/10 border border-white/10 text-[10px] font-mono font-bold uppercase tracking-wider text-sky-300">
            {currentStep.icon}
            <span>{currentStep.badge}</span>
          </div>
          <button
            type="button"
            onClick={finishTour}
            aria-label="Skip guided tour"
            className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            title="Skip walkthrough (you can turn it back on in Settings)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-base font-extrabold tracking-tight text-white">
            {currentStep.title}
          </h3>
          <p className="text-xs leading-relaxed text-slate-300">
            {isMobile ? currentStep.mobileBody : currentStep.desktopBody}
          </p>
        </div>

        {/* Progress Dots */}
        <div className="flex items-center gap-1.5 pt-0.5">
          {steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              aria-label={`Go to step ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === stepIdx
                  ? 'w-6 bg-sky-400'
                  : idx < stepIdx
                    ? 'w-2 bg-emerald-400/70'
                    : 'w-2 bg-white/20 hover:bg-white/35'
              }`}
            />
          ))}
        </div>

        {/* Navigation Footer */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={finishTour}
            className="text-[11px] font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            Skip tour
          </button>

          <div className="flex items-center gap-2">
            {stepIdx > 0 && (
              <button
                type="button"
                onClick={() => setStepIdx((s) => s - 1)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) finishTour();
                else setStepIdx((s) => s + 1);
              }}
              className="px-4 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-[#04131B] text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
            >
              {isLast ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Done — Start Editing</span>
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
