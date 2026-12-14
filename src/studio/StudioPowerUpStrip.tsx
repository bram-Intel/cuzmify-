'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  SlidersHorizontal,
  Star,
  HelpCircle,
  ListOrdered,
  FilePlus2,
  Share2,
  Store,
  Plus,
  X,
  Check,
  LayoutGrid,
} from 'lucide-react';
import type { BusinessBlueprint } from '@/core/blueprint-schema';
import { useEditor } from './engine/EditorContext';
import { getInsertBlocksForPage, isInsertBlockActive } from './sections-catalog';

export interface PowerUpSuggestion {
  id: string;
  label: string;
  doneToast: string;
  kind: 'block' | 'subpage' | 'module';
  blockId?: string;
  pageTitle?: string;
  moduleTab?: 'socials';
  icon: 'compare' | 'reviews' | 'faq' | 'steps' | 'about' | 'socials' | 'shop';
}

const VISUAL_TRANSFORMATION_NICHES = new Set([
  'beauty_makeup',
  'photography_video',
  'events_decor',
  'fashion_tailoring',
  'creative_pro',
]);

/**
 * Computes contextual, niche-aware 1-tap section suggestions that the site does not have yet.
 * Auto-retires once the creator has added 3+ enhancements so power users get a pure canvas.
 */
export function computeStudioPowerUps(bp: BusinessBlueprint | null): {
  suggestions: PowerUpSuggestion[];
  completedUpgrades: number;
} {
  if (!bp) return { suggestions: [], completedUpgrades: 0 };

  const homeBlocks = getInsertBlocksForPage(null);
  const isBlockLive = (id: string) => {
    const def = homeBlocks.find((b) => b.id === id);
    return def ? isInsertBlockActive(def, bp) : false;
  };

  const hasBeforeAfter = isBlockLive('cuzmify-before-after');
  const hasTestimonials = isBlockLive('cuzmify-testimonials');
  const hasFaq = isBlockLive('cuzmify-faq');
  const hasProcess = isBlockLive('cuzmify-process-steps');
  const hasProducts = isBlockLive('cuzmify-products');
  const hasAboutPage = (bp.pages || []).some((p) => p.slug.toLowerCase() === 'about');
  const hasLogoOrSocials =
    Boolean(bp.profile?.logoUrl?.trim()) || (bp.profile?.socialLinks || []).length >= 2;

  const completedUpgrades = [
    hasBeforeAfter,
    hasTestimonials,
    hasFaq,
    hasProcess,
    hasAboutPage,
    hasProducts,
  ].filter(Boolean).length;

  const isVisualNiche = VISUAL_TRANSFORMATION_NICHES.has(bp.nicheId || '');
  const ordered: Array<{ active: boolean; item: PowerUpSuggestion }> = [
    {
      active: hasBeforeAfter,
      item: {
        id: 'before-after',
        label: 'Before & After',
        doneToast: 'Added Before & After slider — tap either photo to customize',
        kind: 'block',
        blockId: 'cuzmify-before-after',
        icon: 'compare',
      },
    },
    {
      active: hasTestimonials,
      item: {
        id: 'testimonials',
        label: 'Client Reviews',
        doneToast: 'Added Client Reviews section — double-tap quotes to edit',
        kind: 'block',
        blockId: 'cuzmify-testimonials',
        icon: 'reviews',
      },
    },
    {
      active: hasFaq,
      item: {
        id: 'faq',
        label: 'FAQs',
        doneToast: 'Added FAQ section — double-tap questions to customize',
        kind: 'block',
        blockId: 'cuzmify-faq',
        icon: 'faq',
      },
    },
    {
      active: hasProcess,
      item: {
        id: 'process-steps',
        label: 'How It Works',
        doneToast: 'Added How It Works steps to your page',
        kind: 'block',
        blockId: 'cuzmify-process-steps',
        icon: 'steps',
      },
    },
    {
      active: hasAboutPage,
      item: {
        id: 'about-page',
        label: 'About Page',
        doneToast: 'Created your /about page and added it to your nav',
        kind: 'subpage',
        pageTitle: 'About',
        icon: 'about',
      },
    },
    {
      active: hasLogoOrSocials,
      item: {
        id: 'logo-socials',
        label: 'Logo & Socials',
        doneToast: 'Opened Logo & Social Links setup',
        kind: 'module',
        moduleTab: 'socials',
        icon: 'socials',
      },
    },
    {
      active: hasProducts,
      item: {
        id: 'products',
        label: 'Products Shop',
        doneToast: 'Added Products & Shop showcase to your page',
        kind: 'block',
        blockId: 'cuzmify-products',
        icon: 'shop',
      },
    },
  ];

  // For non-visual niches (e.g. catering/chefs), lead with Reviews & FAQs ahead of Before & After
  if (!isVisualNiche) {
    const ba = ordered.shift()!;
    ordered.splice(2, 0, ba);
  }

  const suggestions = ordered.filter((entry) => !entry.active).map((entry) => entry.item);
  return { suggestions, completedUpgrades };
}

function PowerUpIcon({ name }: { name: PowerUpSuggestion['icon'] }) {
  switch (name) {
    case 'compare':
      return <SlidersHorizontal className="w-3.5 h-3.5 text-rose-600 shrink-0" />;
    case 'reviews':
      return <Star className="w-3.5 h-3.5 text-amber-500 shrink-0" />;
    case 'faq':
      return <HelpCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    case 'steps':
      return <ListOrdered className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
    case 'about':
      return <FilePlus2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
    case 'socials':
      return <Share2 className="w-3.5 h-3.5 text-[#0D5771] shrink-0" />;
    case 'shop':
      return <Store className="w-3.5 h-3.5 text-violet-600 shrink-0" />;
  }
}

export function openStudioInsertSectionsDrawer() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('cuzmify:open-insert-sections'));
  }
}

export function StudioPowerUpStrip({ compact = false }: { compact?: boolean }) {
  const {
    blueprint,
    projectId,
    service,
    isHydratingSite,
    activePageSlug,
    setActivePageSlug,
    setActiveModuleModal,
    handleSave,
  } = useEditor();

  const storageKey = `cuzmify_powerup_dismissed_${projectId || 'default'}`;
  const [dismissed, setDismissed] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(storageKey) === '1');
    } catch {
      setDismissed(false);
    }
  }, [storageKey]);

  const { suggestions, completedUpgrades } = useMemo(
    () => computeStudioPowerUps(blueprint),
    [blueprint]
  );

  // Only show on Home page, after hydration, if not dismissed, and auto-retire once 3+ enhancements are added
  if (
    isHydratingSite ||
    !blueprint ||
    dismissed ||
    activePageSlug ||
    completedUpgrades >= 3 ||
    suggestions.length === 0
  ) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(storageKey, '1');
    } catch {
      // ignore private browsing quota errors
    }
  };

  const handleApply = (item: PowerUpSuggestion) => {
    if (!service) return;
    if (item.kind === 'module' && item.moduleTab) {
      setActiveModuleModal(item.moduleTab);
      return;
    }
    if (item.kind === 'subpage' && item.pageTitle) {
      const created = service.addSubPage(item.pageTitle);
      if (created) {
        setActivePageSlug(created.slug);
        requestAnimationFrame(() => void handleSave(true));
      }
    } else if (item.kind === 'block' && item.blockId) {
      service.addBlock(item.blockId);
      requestAnimationFrame(() => void handleSave(true));
    }

    setToast(item.doneToast);
    window.setTimeout(() => setToast(null), 3200);
  };

  const visibleItems = suggestions.slice(0, compact ? 4 : 5);

  return (
    <div
      className={
        compact
          ? 'rounded-2xl bg-white border border-slate-200 shadow-2xs px-3 py-2.5 space-y-2'
          : 'w-full max-w-[1280px] rounded-2xl bg-white border border-[#E2E8F0] shadow-2xs px-3.5 py-2 shrink-0'
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[#0D5771] shrink-0" />
          <span className="text-[11px] font-extrabold text-[#0F172A] font-display whitespace-nowrap">
            Make your site stand out
          </span>
          {!compact && toast && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold truncate">
              <Check className="w-3 h-3 shrink-0" />
              <span className="truncate">{toast}</span>
            </span>
          )}
        </div>

        {!compact && (
          <div className="flex items-center gap-1.5 flex-wrap flex-1 justify-end">
            {visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleApply(item)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 hover:bg-[#0D5771]/8 border border-slate-200 hover:border-[#0D5771]/30 text-[11px] font-bold text-slate-800 hover:text-[#0D5771] transition-all cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3 text-slate-400" />
                <PowerUpIcon name={item.icon} />
                <span>{item.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={openStudioInsertSectionsDrawer}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0D5771]/8 hover:bg-[#0D5771]/15 text-[#0D5771] text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
            >
              <LayoutGrid className="w-3 h-3" />
              <span>All Sections</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          title="Hide suggestions"
          aria-label="Hide section suggestions"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {compact && (
        <>
          {toast && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{toast}</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleApply(item)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 active:bg-[#0D5771]/10 border border-slate-200 text-[11px] font-bold text-slate-800 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3 h-3 text-slate-400" />
                <PowerUpIcon name={item.icon} />
                <span>{item.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={openStudioInsertSectionsDrawer}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0D5771]/10 text-[#0D5771] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LayoutGrid className="w-3 h-3" />
              <span>All Sections</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
