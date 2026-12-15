'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  FilePlus2,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Plus,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { BlueprintSiteRenderer } from '@/components/site-renderer/BlueprintSiteRenderer';
import { RESPONSIVE_CORE_CSS } from '@/core/responsive-core';
import { resolveTemplateGoogleFontsUrl } from '@/core/template-engines';
import { getAssetRenderSource, isVideoMediaUrl } from '@/core/media-utils';
import { uploadMediaFile } from '@/lib/media-upload';
import { openStudioInsertSectionsDrawer } from './StudioPowerUpStrip';
import { useEditor } from './engine/EditorContext';
import {
  applyMobileImageReplacement,
  applyMobileTextEdit,
  resolveBeforeAfterImageTarget,
  resolveEditableTextAction,
  resolveMobileImageTarget,
  type MobileImageTarget,
  type MobileTextTarget,
} from './mobile-preview-edit';
import {
  normalizePageSlug,
  type BlueprintPage,
  type BlueprintSlotId,
  type BusinessBlueprint,
  type MediaVaultAsset,
} from '@/core/blueprint-schema';
import {
  buildPageSectionsForSlug,
  buildSlotSectionLabel,
  type CanonicalSectionItem,
} from './sections-catalog';

interface OverlayRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const BLOCK_SLOT_IDS = new Set<string>([
  'top_bar',
  'hero_above',
  'hero_below',
  'services_above',
  'services_below',
  'booking_above',
  'booking_below',
  'footer',
]);

function findSectionElement(node: HTMLElement | null, root: HTMLElement | null): HTMLElement | null {
  if (!node || !root) return null;
  let curr: HTMLElement | null = node;
  while (curr && curr !== root) {
    const tag = curr.tagName.toLowerCase();
    const slotAttr = curr.getAttribute('data-cuzmify-slot');
    if (slotAttr && BLOCK_SLOT_IDS.has(slotAttr)) {
      return curr;
    }
    if (
      tag === 'nav' ||
      tag === 'footer' ||
      curr.hasAttribute('data-cuzmify-type') ||
      curr.hasAttribute('data-cuzmify-section-id')
    ) {
      return curr;
    }
    if (tag === 'section') {
      // If an AI-injected slot contains a bare <section>, select the enclosing slot wrapper instead
      const enclosingSlot = curr.parentElement?.closest<HTMLElement>('[data-cuzmify-slot]');
      if (enclosingSlot && root.contains(enclosingSlot)) {
        const encSlotName = enclosingSlot.getAttribute('data-cuzmify-slot') || '';
        if (BLOCK_SLOT_IDS.has(encSlotName)) return enclosingSlot;
      }
      return curr;
    }
    curr = curr.parentElement;
  }
  return null;
}

function matchCanonicalSection(
  el: HTMLElement | null,
  canonicalList: CanonicalSectionItem[],
  activePageSlug?: string | null,
  blueprint?: BusinessBlueprint | null
): CanonicalSectionItem | null {
  if (!el) return null;
  const tag = el.tagName.toLowerCase();
  const id = el.getAttribute('id') || '';
  const czType = el.getAttribute('data-cuzmify-type') || '';
  const secId = el.getAttribute('data-cuzmify-section-id') || '';
  const slotAttr = el.getAttribute('data-cuzmify-slot') || '';

  if (tag === 'footer' || czType === 'footer' || slotAttr === 'footer') {
    return canonicalList.find((s) => s.sectionKey === 'footer') || null;
  }
  if (slotAttr && BLOCK_SLOT_IDS.has(slotAttr)) {
    const match = canonicalList.find((s) => s.slotId === slotAttr);
    if (match) return match;
    return {
      key: `slot:${slotAttr}`,
      sectionKey: 'slot',
      slotId: slotAttr as BlueprintSlotId,
      domId: `slot:${slotAttr}`,
      label: buildSlotSectionLabel(slotAttr as BlueprintSlotId, el.innerHTML),
      badge: 'Custom',
      reorderable: false,
    };
  }
  if (czType === 'subpage-hero') {
    const existing = canonicalList.find((s) => s.sectionKey === 'subpage-hero');
    if (existing) return existing;
    const slug = el.getAttribute('data-cuzmify-page-slug') || activePageSlug || '';
    const pg = (blueprint?.pages || []).find((p) => p.slug.toLowerCase() === slug.toLowerCase());
    return {
      key: 'subpage-hero',
      sectionKey: 'subpage-hero',
      domId: 'subpage-hero',
      label: pg ? `${pg.title} Header` : 'Page Header',
      badge: 'Page',
      reorderable: false,
    };
  }
  if (secId || czType === 'custom-section') {
    const targetId = secId || id;
    const match = canonicalList.find((s) => s.customSectionId === targetId);
    if (match) return match;
    if (activePageSlug && blueprint?.pages) {
      const pg = blueprint.pages.find((p) => p.slug.toLowerCase() === activePageSlug.toLowerCase());
      const subSec = (pg?.sections || []).find((s) => s.id === targetId);
      if (subSec) {
        return {
          key: `subpage:${activePageSlug}:${subSec.id}`,
          sectionKey: 'custom',
          customSectionId: subSec.id,
          domId: subSec.id,
          label: subSec.title?.trim() || 'Page Section',
          badge: 'Section',
          reorderable: false,
        };
      }
    }
  }
  if (tag === 'nav' || czType === 'navbar') {
    return canonicalList.find((s) => s.sectionKey === 'navbar') || null;
  }
  const normalized = czType === 'gallery' ? 'portfolio' : id || czType;
  return canonicalList.find((s) => s.sectionKey === normalized || s.domId === normalized) || null;
}

function measureRelativeRect(el: HTMLElement, container: HTMLElement): OverlayRect {
  const elRect = el.getBoundingClientRect();
  const cRect = container.getBoundingClientRect();
  const scaleX = container.offsetWidth > 0 ? cRect.width / container.offsetWidth : 1;
  const scaleY = container.offsetHeight > 0 ? cRect.height / container.offsetHeight : 1;
  return {
    top: (elRect.top - cRect.top) / (scaleY || 1),
    left: (elRect.left - cRect.left) / (scaleX || 1),
    width: elRect.width / (scaleX || 1),
    height: elRect.height / (scaleY || 1),
  };
}

interface ActiveInlineEdit {
  target: MobileTextTarget;
  rect: OverlayRect;
  stageWidth: number;
  stageHeight: number;
  original: string;
  draft: string;
}

const MemoizedDesktopSiteRenderer = React.memo(function MemoizedDesktopSiteRenderer({
  blueprint,
  templateId,
  siteId,
  studioEditable,
  activePageSlug,
}: {
  blueprint: BusinessBlueprint;
  templateId: string;
  siteId: string;
  studioEditable: boolean;
  activePageSlug: string | null;
}) {
  return (
    <BlueprintSiteRenderer
      blueprint={blueprint}
      templateId={templateId}
      siteId={siteId}
      enableTelemetry={false}
      studioEditable={studioEditable}
      activePageSlug={activePageSlug}
    />
  );
});

export function ReactBlockCanvas() {
  const {
    blueprint,
    templateId,
    projectId,
    service,
    breakpoint,
    isPreviewMode,
    setSelectedComponent,
    setActiveModuleModal,
    attachSelectedToChat,
    handleSave,
    setSaveToast,
    activePageSlug,
    setActivePageSlug,
  } = useEditor();

  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const swapFileInputRef = useRef<HTMLInputElement>(null);

  const [selectedEl, setSelectedEl] = useState<HTMLElement | null>(null);
  const [selectedSection, setSelectedSection] = useState<CanonicalSectionItem | null>(null);
  const [selectedRect, setSelectedRect] = useState<OverlayRect | null>(null);

  const [hoveredSection, setHoveredSection] = useState<CanonicalSectionItem | null>(null);
  const [hoveredRect, setHoveredRect] = useState<OverlayRect | null>(null);
  const lastHoveredElRef = useRef<HTMLElement | null>(null);

  const [activeInlineEdit, setActiveInlineEdit] = useState<ActiveInlineEdit | null>(null);
  const inlineInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const lastTextClickRef = useRef<{ el: HTMLElement | null; time: number }>({ el: null, time: 0 });

  const [swapMediaTarget, setSwapMediaTarget] = useState<MobileImageTarget | null>(null);
  const [isUploadingSwap, setIsUploadingSwap] = useState(false);
  const [addingPage, setAddingPage] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState('');
  const [zoomMode, setZoomMode] = useState<'fit' | 'actual'>('fit');
  const [availWidth, setAvailWidth] = useState<number>(0);
  const [stageNaturalHeight, setStageNaturalHeight] = useState<number>(0);

  // Auto-reset to Fit view when switching Desktop / Tablet / Mobile so every view opens cleanly framed
  useEffect(() => {
    setZoomMode('fit');
  }, [breakpoint]);

  // Measure available center pane width & stage natural height for Framer-style Auto-Fit scaling
  useEffect(() => {
    const scroller = scrollWrapRef.current;
    if (!scroller || typeof ResizeObserver === 'undefined') return;
    const syncAvail = () => setAvailWidth(scroller.clientWidth);
    syncAvail();
    const ro = new ResizeObserver(syncAvail);
    ro.observe(scroller);
    return () => ro.disconnect();
  }, [blueprint]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const syncHeight = () => setStageNaturalHeight(stage.offsetHeight || stage.scrollHeight);
    syncHeight();
    const ro = new ResizeObserver(syncHeight);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [blueprint, breakpoint, activePageSlug, zoomMode]);

  const subPages = blueprint?.pages || [];

  // Reset to Home if active sub-page was deleted
  useEffect(() => {
    if (activePageSlug && !subPages.some((p) => p.slug === activePageSlug)) {
      setActivePageSlug(null);
    }
  }, [activePageSlug, subPages]);

  const handleQuickAddSubPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!service || !blueprint) return;
    const rawTitle = newPageTitle.trim();
    if (!rawTitle) return;
    const existingMatch = (blueprint.pages || []).find(
      (p) => p.slug.toLowerCase() === normalizePageSlug(rawTitle)
    );
    if (existingMatch) {
      setActivePageSlug(existingMatch.slug);
      setAddingPage(false);
      setNewPageTitle('');
      return;
    }
    const created = service.addSubPage(rawTitle);
    if (!created) {
      setSaveToast('Choose a different page name (e.g. About, Pricing, Lookbook).');
      setTimeout(() => setSaveToast(null), 2400);
      return;
    }
    setActivePageSlug(created.slug);
    setAddingPage(false);
    setNewPageTitle('');
    setSaveToast(`✓ Added /${created.slug} page`);
    setTimeout(() => setSaveToast(null), 2400);
    requestAnimationFrame(() => void handleSave(true));
  };

  const handleDeleteSubPage = (slug: string) => {
    if (!service) return;
    service.deleteSubPage(slug);
    if (activePageSlug === slug) setActivePageSlug(null);
    setSaveToast(`Removed /${slug} page`);
    setTimeout(() => setSaveToast(null), 2200);
    requestAnimationFrame(() => void handleSave(true));
  };

  const canonicalSections = useMemo(
    () => buildPageSectionsForSlug(blueprint, activePageSlug),
    [blueprint, activePageSlug]
  );
  const reorderableSections = useMemo(
    () => canonicalSections.filter((s) => s.reorderable),
    [canonicalSections]
  );

  // Inject active template Google Fonts & responsive core CSS cleanly in <head>
  const activeFontUrl = resolveTemplateGoogleFontsUrl(templateId, blueprint);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const fontUrl = activeFontUrl;

    let linkEl = document.getElementById('cuzmify-studio-template-fonts') as HTMLLinkElement | null;
    if (!linkEl) {
      linkEl = document.createElement('link');
      linkEl.id = 'cuzmify-studio-template-fonts';
      linkEl.rel = 'stylesheet';
      document.head.appendChild(linkEl);
    }
    if (linkEl.href !== fontUrl) {
      linkEl.href = fontUrl;
    }

    let coreStyle = document.getElementById('cuzmify-studio-core-css') as HTMLStyleElement | null;
    if (!coreStyle) {
      coreStyle = document.createElement('style');
      coreStyle.id = 'cuzmify-studio-core-css';
      document.head.appendChild(coreStyle);
    }
    coreStyle.textContent = RESPONSIVE_CORE_CSS;
  }, [activeFontUrl]);

  const clearSelection = useCallback(() => {
    setSelectedEl(null);
    setSelectedSection(null);
    setSelectedRect(null);
    setSwapMediaTarget(null);
    setActiveInlineEdit(null);
    service?.setReactSelectedElement(null);
    setSelectedComponent({ type: null, traits: {} });
  }, [service, setSelectedComponent]);

  // Clear selection when entering Live Preview mode
  useEffect(() => {
    if (isPreviewMode) {
      setActiveInlineEdit(null);
      clearSelection();
      setHoveredSection(null);
      setHoveredRect(null);
      lastHoveredElRef.current = null;
    }
  }, [isPreviewMode, clearSelection]);

  // Auto-focus & select text cleanly when inline editor opens (zero contentEditable focus races)
  useEffect(() => {
    if (!activeInlineEdit) return;
    const raf = requestAnimationFrame(() => {
      const inp = inlineInputRef.current;
      if (inp) {
        inp.focus();
        inp.select();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [activeInlineEdit?.target, activeInlineEdit?.rect.top, activeInlineEdit?.rect.left]);

  // Keep overlay rect fresh on resize / breakpoint switch / blueprint mutation
  useEffect(() => {
    if (!selectedEl || !stageRef.current || !selectedEl.isConnected) {
      if (selectedEl && !selectedEl.isConnected) {
        setSelectedRect(null);
      }
      return;
    }
    const update = () => {
      if (selectedEl.isConnected && stageRef.current) {
        setSelectedRect(measureRelativeRect(selectedEl, stageRef.current));
      }
    };
    const raf = requestAnimationFrame(update);
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', update);
    };
  }, [selectedEl, breakpoint, blueprint]);

  // Listen for LeftPanel `Page Sections` click -> scroll smoothly and highlight that exact section
  useEffect(() => {
    const handleFocusSection = (e: Event) => {
      const detail = (e as CustomEvent<{ domId?: string; sectionKey?: string }>).detail;
      const stage = stageRef.current;
      if (!detail || !stage) return;

      let target: HTMLElement | null = null;
      if (detail.domId?.startsWith('slot:')) {
        const slotName = detail.domId.slice(5);
        target = stage.querySelector<HTMLElement>(`[data-cuzmify-slot="${CSS.escape(slotName)}"]`);
      } else if (detail.domId) {
        target = stage.querySelector<HTMLElement>(
          `[id="${CSS.escape(detail.domId)}"], [data-cuzmify-section-id="${CSS.escape(detail.domId)}"]`
        );
      }
      if (!target && detail.sectionKey === 'navbar') {
        target = stage.querySelector<HTMLElement>('nav[data-cuzmify-type="navbar"], nav');
      }
      if (!target && detail.sectionKey === 'footer') {
        target = stage.querySelector<HTMLElement>('footer[data-cuzmify-type="footer"], footer');
      }
      if (!target && detail.sectionKey) {
        const mappedType = detail.sectionKey === 'portfolio' ? 'gallery' : detail.sectionKey;
        target = stage.querySelector<HTMLElement>(
          `[data-cuzmify-type="${mappedType}"], [id="${CSS.escape(detail.sectionKey)}"]`
        );
      }

      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const matched = matchCanonicalSection(target, canonicalSections, activePageSlug, blueprint);
        setSelectedEl(target);
        setSelectedSection(matched);
        setSelectedRect(measureRelativeRect(target, stage));
        service?.setReactSelectedElement(target);
        setSelectedComponent({
          type:
            target.getAttribute('data-cuzmify-slot') ||
            target.getAttribute('data-cuzmify-type') ||
            target.tagName.toLowerCase(),
          traits: {
            id: target.getAttribute('id') || target.getAttribute('data-cuzmify-slot') || '',
            sectionKey: matched?.sectionKey || '',
            sectionLabel: matched?.label || '',
            customSectionId: matched?.customSectionId || '',
            slotId: matched?.slotId || '',
            domId: matched?.domId || '',
            activePageSlug: activePageSlug || '',
          },
        });
      }
    };

    window.addEventListener('cuzmify:focus-section', handleFocusSection);
    return () => window.removeEventListener('cuzmify:focus-section', handleFocusSection);
  }, [canonicalSections, activePageSlug, blueprint, service, setSelectedComponent]);

  // Listen for Esc or RightPanel `deselect()` to clear selection cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeInlineEdit) {
          e.preventDefault();
          setActiveInlineEdit(null);
          return;
        }
        if (selectedEl) {
          clearSelection();
        }
      }
    };
    const onClear = () => clearSelection();
    window.addEventListener('keydown', onKey);
    window.addEventListener('cuzmify:clear-selection', onClear);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('cuzmify:clear-selection', onClear);
    };
  }, [activeInlineEdit, selectedEl, clearSelection]);

  const commitInlineTextEdit = useCallback(
    (edit: ActiveInlineEdit | null) => {
      setActiveInlineEdit(null);
      if (!edit || !service) return;
      const nextValue = edit.draft.trim();
      if (!nextValue || nextValue === edit.original.trim()) return;

      const latestBp = service.getBlueprint();
      const applied = applyMobileTextEdit(latestBp, edit.target, nextValue);
      if (!applied.changed) {
        setSaveToast('Could not save inline edit here — click AI to edit this block.');
        setTimeout(() => setSaveToast(null), 2600);
        return;
      }
      service.applyExternalBlueprint(applied.blueprint, projectId);
      setSaveToast(`✓ ${applied.summary || `Updated ${edit.target.label}`}`);
      setTimeout(() => setSaveToast(null), 2200);
      requestAnimationFrame(() => void handleSave(true));
    },
    [service, projectId, handleSave, setSaveToast]
  );

  const startInlineTextEdit = useCallback(
    (targetEl: HTMLElement, textTarget: MobileTextTarget) => {
      if (!blueprint || !service || !stageRef.current) return;
      const rect = measureRelativeRect(targetEl, stageRef.current);
      const initialVal = textTarget.value || (targetEl.innerText || targetEl.textContent || '').trim();
      setActiveInlineEdit({
        target: textTarget,
        rect,
        stageWidth: stageRef.current.offsetWidth || 960,
        stageHeight: stageRef.current.offsetHeight || 800,
        original: initialVal,
        draft: initialVal,
      });
    },
    [blueprint, service]
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPreviewMode || activeInlineEdit || !stageRef.current) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-cuzmify-canvas-chrome="true"]')) return;
    const secEl = findSectionElement(target, stageRef.current);
    if (secEl === lastHoveredElRef.current) return;
    lastHoveredElRef.current = secEl;
    if (!secEl) {
      setHoveredSection(null);
      setHoveredRect(null);
      return;
    }
    const matched = matchCanonicalSection(secEl, canonicalSections, activePageSlug, blueprint);
    setHoveredSection(matched);
    setHoveredRect(measureRelativeRect(secEl, stageRef.current));
  };

  const handleMouseLeave = () => {
    lastHoveredElRef.current = null;
    setHoveredSection(null);
    setHoveredRect(null);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPreviewMode || !stageRef.current || !blueprint) return;
    const rawTarget = e.target as HTMLElement | null;
    if (!rawTarget || rawTarget.closest('[data-cuzmify-canvas-chrome="true"]')) return;

    // Clicking outside the active inline popover commits changes cleanly
    if (activeInlineEdit) {
      commitInlineTextEdit(activeInlineEdit);
      return;
    }

    // Prevent links/forms from navigating away while in Edit Mode
    const anchorOrBtn = rawTarget.closest('a, button[type="submit"]');
    if (anchorOrBtn) {
      e.preventDefault();
    }

    // 0. Check if clicked a multi-page nav link -> switch active Studio page cleanly
    const navPageLink = rawTarget.closest<HTMLElement>('[data-cuzmify-page-slug]');
    if (navPageLink && navPageLink.tagName.toLowerCase() === 'a') {
      e.preventDefault();
      e.stopPropagation();
      const targetSlug = navPageLink.getAttribute('data-cuzmify-page-slug') || '';
      clearSelection();
      setActivePageSlug(targetSlug || null);
      return;
    }

    // 0b. Ignore clicks on hero slideshow dots so slide switching works cleanly without opening image swapper
    if (rawTarget.closest('[data-cuzmify-slideshow-nav]')) {
      return;
    }

    // 1. Check if clicked a Brand Logo -> open Logo & Socials module directly
    const logoEl = rawTarget.closest<HTMLElement>('[data-cuzmify-img-role="logo"]');
    if (logoEl) {
      e.preventDefault();
      e.stopPropagation();
      setActiveModuleModal('socials');
      return;
    }

    // 2. Check if clicked an editable Hero / Service / Gallery / Before & After photo or button -> show Swap Media bar
    const mediaEl = rawTarget.closest<HTMLElement>('[data-cuzmify-img-role]');
    if (mediaEl) {
      const imgTarget = resolveMobileImageTarget(mediaEl, blueprint);
      if (imgTarget) {
        e.preventDefault();
        e.stopPropagation();
        setSwapMediaTarget(imgTarget);
      }
    } else {
      setSwapMediaTarget(null);
    }

    // 2.5 Dual double-click detection (handles fast clicks on mice/trackpads even if dblclick is interrupted)
    const point = { clientX: e.clientX, clientY: e.clientY };
    const resolvedText = resolveEditableTextAction(rawTarget, blueprint, templateId, point);
    if (resolvedText) {
      const now = Date.now();
      const prev = lastTextClickRef.current;
      if (prev.el === resolvedText.targetEl && now - prev.time <= 480) {
        lastTextClickRef.current = { el: null, time: 0 };
        e.preventDefault();
        e.stopPropagation();
        startInlineTextEdit(resolvedText.targetEl, resolvedText.target);
        return;
      }
      lastTextClickRef.current = { el: resolvedText.targetEl, time: now };
    } else {
      lastTextClickRef.current = { el: null, time: 0 };
    }

    // 3. Select enclosing section & track clicked element for AI Targeting
    const secEl = findSectionElement(rawTarget, stageRef.current);
    if (secEl) {
      const matched = matchCanonicalSection(secEl, canonicalSections, activePageSlug, blueprint);
      setSelectedEl(secEl);
      setSelectedSection(matched);
      setSelectedRect(measureRelativeRect(secEl, stageRef.current));
      const focusEl =
        rawTarget.closest<HTMLElement>('[data-cuzmify-field], h1, h2, h3, h4, p, a, button, b, strong, img') || secEl;
      service?.setReactSelectedElement(focusEl);
      setSelectedComponent({
        type:
          focusEl.getAttribute('data-cuzmify-field') ||
          secEl.getAttribute('data-cuzmify-slot') ||
          secEl.getAttribute('data-cuzmify-type') ||
          focusEl.tagName.toLowerCase(),
        traits: {
          id: secEl.getAttribute('id') || secEl.getAttribute('data-cuzmify-slot') || '',
          sectionKey: matched?.sectionKey || '',
          sectionLabel: matched?.label || '',
          customSectionId: matched?.customSectionId || '',
          slotId: matched?.slotId || '',
          domId: matched?.domId || '',
          activePageSlug: activePageSlug || '',
        },
      });
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPreviewMode || !blueprint || !stageRef.current) return;
    const rawTarget = e.target as HTMLElement | null;
    if (!rawTarget || rawTarget.closest('[data-cuzmify-canvas-chrome="true"]')) return;

    const point = { clientX: e.clientX, clientY: e.clientY };
    const resolved = resolveEditableTextAction(rawTarget, blueprint, templateId, point);
    if (resolved) {
      lastTextClickRef.current = { el: null, time: 0 };
      e.preventDefault();
      e.stopPropagation();
      startInlineTextEdit(resolved.targetEl, resolved.target);
    }
  };

  const handleMoveSelected = (dir: -1 | 1) => {
    if (!service || !selectedSection || !selectedSection.reorderable) return;
    const rIdx = reorderableSections.findIndex((s) => s.key === selectedSection.key);
    const target = reorderableSections[rIdx + dir];
    if (!target) return;
    if (activePageSlug) {
      service.moveSubPageSection(activePageSlug, selectedSection.key, target.key);
    } else {
      service.moveCanonicalSection(selectedSection.key, target.key);
    }
    setSaveToast(`✓ Moved "${selectedSection.label}" ${dir < 0 ? 'up' : 'down'}`);
    setTimeout(() => setSaveToast(null), 2000);
  };

  const handleDeleteSelected = () => {
    if (!service || !selectedSection || selectedSection.sectionKey === 'subpage-hero') return;
    const label = selectedSection.label;
    service.removeSectionByDescriptor({
      sectionKey: selectedSection.sectionKey,
      customSectionId: selectedSection.customSectionId,
      slotId: selectedSection.slotId,
      pageSlug: activePageSlug || undefined,
    });
    clearSelection();
    setSaveToast(`Removed "${label}"`);
    setTimeout(() => setSaveToast(null), 2200);
  };

  const handleTargetSelectedInAi = () => {
    if (selectedEl) {
      service?.setReactSelectedElement(selectedEl);
    }
    attachSelectedToChat();
  };

  const handleSwapMediaWithAsset = (pickedAsset: MediaVaultAsset) => {
    if (!service || !swapMediaTarget) return;
    const latestBp = service.getBlueprint();
    const applied = applyMobileImageReplacement(latestBp, swapMediaTarget, pickedAsset);
    service.applyExternalBlueprint(applied.blueprint, projectId);
    setSaveToast(`✓ ${applied.summary || `Swapped ${swapMediaTarget.label}`}`);
    setTimeout(() => setSaveToast(null), 2400);
    setSwapMediaTarget(null);
    requestAnimationFrame(() => void handleSave(true));
  };

  const handleSwapFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !service || !swapMediaTarget) return;
    setIsUploadingSwap(true);
    try {
      const { url } = await uploadMediaFile(file, { maxDimension: 1280, quality: 0.82 });
      if (url) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ') || 'Uploaded Photo';
        const isVid = file.type.startsWith('video/') || isVideoMediaUrl(url);
        const uploadRoleType: MediaVaultAsset['type'] =
          swapMediaTarget.role === 'hero'
            ? 'hero'
            : swapMediaTarget.role === 'gallery'
              ? isVid
                ? 'video'
                : 'gallery'
              : swapMediaTarget.role === 'service'
                ? 'service'
                : swapMediaTarget.role === 'product'
                  ? 'product'
                  : 'general';
        const created = service.addMediaAsset({
          url,
          thumbnailUrl: isVid ? undefined : url,
          name: cleanName,
          type: uploadRoleType,
          mediaKind: isVid ? 'video' : 'image',
          source: 'upload',
        });
        handleSwapMediaWithAsset(created);
      }
    } catch {
      setSaveToast('Could not upload photo. Try a smaller image.');
      setTimeout(() => setSaveToast(null), 2600);
    } finally {
      setIsUploadingSwap(false);
    }
  };

  const activeToolbarSection = selectedSection || hoveredSection;
  const activeToolbarRect = selectedRect || hoveredRect;
  const activeRIdx =
    activeToolbarSection && activeToolbarSection.reorderable
      ? reorderableSections.findIndex((s) => s.key === activeToolbarSection.key)
      : -1;

  const targetViewportWidth =
    breakpoint === 'mobile' ? 390 : breakpoint === 'tablet' ? 820 : 1280;

  // On wide monitors (>= 1280px center pane), desktop fills edge-to-edge at 100% cleanly;
  // on laptops with both panels open, Fit mode smoothly scales the full 1280px/820px page into view with zero horizontal scrollbar.
  const effectiveStageWidth =
    breakpoint === 'desktop' && availWidth >= targetViewportWidth ? availWidth : targetViewportWidth;

  const canvasScale =
    zoomMode === 'fit' && availWidth > 0 && availWidth < effectiveStageWidth
      ? Math.max(0.35, Math.min(1, (availWidth - 20) / effectiveStageWidth))
      : 1;
  const invScale = canvasScale < 1 ? 1 / canvasScale : 1;
  const zoomPercent = Math.round(canvasScale * 100);
  const canToggleZoom = availWidth > 0 && availWidth < effectiveStageWidth;

  const viewportFrameClass =
    breakpoint === 'mobile'
      ? 'shadow-[0_12px_40px_rgba(15,23,42,0.16)] rounded-b-2xl border-x border-slate-200'
      : breakpoint === 'tablet'
        ? 'shadow-[0_12px_40px_rgba(15,23,42,0.12)] rounded-b-2xl border-x border-slate-200'
        : canvasScale < 1
          ? 'shadow-[0_14px_42px_rgba(15,23,42,0.14)] rounded-xl border border-slate-200/90'
          : 'shadow-[0_12px_40px_rgba(15,23,42,0.08)]';

  const viewportLabel =
    breakpoint === 'mobile' ? 'Mobile' : breakpoint === 'tablet' ? 'Tablet' : 'Desktop';

  const vaultImages = (blueprint?.mediaVault || []).filter((m) => {
    const src = getAssetRenderSource(m) || m.url;
    return Boolean(src);
  });

  if (!blueprint) return null;

  return (
    <div className="relative flex-1 w-full h-full min-h-0 flex flex-col overflow-hidden bg-[#E2E8F0]/55">
      {/* Compact Multi-Page Switcher Bar (pinned cleanly above scroll stage so it never overlaps the site's sticky navbar) */}
      <div
        data-cuzmify-canvas-chrome="true"
        className="shrink-0 z-30 px-3 py-1.5 bg-white border-b border-slate-200/90 flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
            Pages:
          </span>
          <button
            type="button"
            onClick={() => {
              clearSelection();
              setActivePageSlug(null);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-all shrink-0 ${
              !activePageSlug
                ? 'bg-[#0D5771] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Home (/)
          </button>
          {subPages.map((pg) => {
            const isCurrent = activePageSlug === pg.slug;
            return (
              <div
                key={pg.id || pg.slug}
                className={`inline-flex items-center rounded-lg text-[11px] font-bold transition-all shrink-0 ${
                  isCurrent
                    ? 'bg-[#0D5771] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    clearSelection();
                    setActivePageSlug(pg.slug);
                  }}
                  className="px-2.5 py-1 cursor-pointer"
                >
                  {pg.navLabel || pg.title} <span className="opacity-65 font-mono text-[10px]">/{pg.slug}</span>
                </button>
                {!isPreviewMode && (
                  <button
                    type="button"
                    onClick={() => handleDeleteSubPage(pg.slug)}
                    title={`Delete /${pg.slug} page`}
                    className="pr-1.5 pl-0.5 py-1 opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="shrink-0 flex items-center gap-2">
          {canToggleZoom ? (
            <button
              type="button"
              onClick={() => setZoomMode((m) => (m === 'fit' ? 'actual' : 'fit'))}
              title={
                zoomMode === 'fit'
                  ? `Showing full ${viewportLabel} page scaled to fit (${zoomPercent}%). Click for 100% actual size.`
                  : `Showing 100% actual size. Click to fit full ${viewportLabel} page in view.`
              }
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold cursor-pointer transition-colors ${
                zoomMode === 'fit'
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-600'
                  : 'bg-[#0D5771]/10 hover:bg-[#0D5771]/15 border-[#0D5771]/30 text-[#0D5771]'
              }`}
            >
              <span>{zoomMode === 'fit' ? `Fit · ${zoomPercent}%` : '100%'}</span>
            </button>
          ) : (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-mono font-semibold text-slate-500">
              {viewportLabel} · 100%
            </span>
          )}
          {!isPreviewMode && (
            <div>
              {addingPage ? (
                <form onSubmit={handleQuickAddSubPage} className="flex items-center gap-1">
                  <input
                    type="text"
                    autoFocus
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="e.g. About, Pricing"
                    className="w-36 px-2 py-1 rounded-lg text-[11px] bg-slate-50 border border-slate-300 focus:outline-none focus:border-[#0D5771]"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 rounded-lg bg-[#0D5771] text-white text-[10px] font-bold cursor-pointer"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingPage(false);
                      setNewPageTitle('');
                    }}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setAddingPage(true)}
                  className="px-2.5 py-1 rounded-lg bg-[#0D5771]/10 hover:bg-[#0D5771]/18 text-[#0D5771] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <FilePlus2 className="w-3 h-3" />
                  <span>Add Page</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Scrollable Auto-Fit Viewport Stage (shrinks true 1280px Desktop / 820px Tablet cleanly into view like Framer, or 100% with horizontal scroll) */}
      <div
        ref={scrollWrapRef}
        className={`relative flex-1 w-full min-h-0 overflow-y-auto bg-[#E2E8F0]/55 ${
          zoomMode === 'actual' ? 'overflow-x-auto' : 'overflow-x-hidden'
        }`}
      >
        <div
          style={{
            position: 'relative',
            width: Math.round(effectiveStageWidth * canvasScale),
            height: canvasScale < 1 && stageNaturalHeight > 0 ? Math.ceil(stageNaturalHeight * canvasScale) : undefined,
            minHeight: canvasScale < 1 ? undefined : '100%',
            margin: canvasScale < 1 ? '10px auto 16px' : '0 auto',
          }}
        >
        {/* Responsive Viewport Frame (absolute inside exact-height sizer when scaled so unscaled height leaves zero dead space under footer) */}
        <div
          ref={stageRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onClick={handleCanvasClick}
          onDoubleClick={handleCanvasDoubleClick}
          style={{
            position: canvasScale < 1 ? 'absolute' : 'relative',
            top: canvasScale < 1 ? 0 : undefined,
            left: canvasScale < 1 ? 0 : undefined,
            width: effectiveStageWidth,
            transform: canvasScale < 1 ? `scale(${canvasScale})` : 'translateZ(0)',
            transformOrigin: 'top left',
            contain: 'layout',
          }}
          className={`${canvasScale < 1 ? '' : 'min-h-full '}bg-white overflow-x-clip ${!isPreviewMode ? 'cz-desktop-editable-stage' : ''} ${viewportFrameClass}`}
        >
        {!isPreviewMode && (
          <style>{`
            .cz-desktop-editable-stage [data-cuzmify-field],
            .cz-desktop-editable-stage [data-cuzmify-slot] h1,
            .cz-desktop-editable-stage [data-cuzmify-slot] h2,
            .cz-desktop-editable-stage [data-cuzmify-slot] h3,
            .cz-desktop-editable-stage [data-cuzmify-slot] h4,
            .cz-desktop-editable-stage [data-cuzmify-slot] p,
            .cz-desktop-editable-stage [data-cuzmify-slot] b,
            .cz-desktop-editable-stage [data-cuzmify-slot] strong,
            .cz-desktop-editable-stage [data-cuzmify-slot] li,
            .cz-desktop-editable-stage [data-cuzmify-slot] a,
            .cz-desktop-editable-stage [data-cuzmify-slot] span,
            .cz-desktop-editable-stage [data-cuzmify-type="custom-section"] h1,
            .cz-desktop-editable-stage [data-cuzmify-type="custom-section"] h2,
            .cz-desktop-editable-stage [data-cuzmify-type="custom-section"] h3,
            .cz-desktop-editable-stage [data-cuzmify-type="custom-section"] p,
            .cz-desktop-editable-stage [data-cuzmify-type="custom-section"] b {
              cursor: text;
              transition: outline-color 120ms ease;
            }
            .cz-desktop-editable-stage [data-cuzmify-field]:hover,
            .cz-desktop-editable-stage [data-cuzmify-slot] h1:hover,
            .cz-desktop-editable-stage [data-cuzmify-slot] h2:hover,
            .cz-desktop-editable-stage [data-cuzmify-slot] h3:hover,
            .cz-desktop-editable-stage [data-cuzmify-slot] h4:hover,
            .cz-desktop-editable-stage [data-cuzmify-slot] p:hover,
            .cz-desktop-editable-stage [data-cuzmify-slot] b:hover,
            .cz-desktop-editable-stage [data-cuzmify-slot] strong:hover,
            .cz-desktop-editable-stage [data-cuzmify-slot] li:hover {
              outline: 1px dashed rgba(52, 152, 227, 0.6);
              outline-offset: 3px;
              border-radius: 4px;
            }
            .cz-desktop-editable-stage [data-cuzmify-img-role]:hover {
              outline: 2px solid rgba(52, 152, 227, 0.85);
              outline-offset: 2px;
            }
          `}</style>
        )}
        <MemoizedDesktopSiteRenderer
          blueprint={blueprint}
          templateId={templateId}
          siteId={projectId}
          studioEditable={!isPreviewMode}
          activePageSlug={activePageSlug}
        />

        {/* Studio-only canvas footer discovery button (never shown on live visitor sites) */}
        {!isPreviewMode && (
          <div className="py-5 px-6 bg-slate-50/95 border-t border-slate-200 flex justify-center">
            <button
              type="button"
              onClick={openStudioInsertSectionsDrawer}
              className="px-5 py-2.5 rounded-xl border border-dashed border-[#0D5771]/35 bg-white hover:bg-[#0D5771]/5 hover:border-[#0D5771]/60 text-[#0D5771] text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer shadow-2xs"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Add a section</span>
              <span className="text-[11px] font-normal text-slate-500">
                · Before &amp; After, Client Reviews, FAQs, Shop &amp; more
              </span>
            </button>
          </div>
        )}

        {/* Anchored Inline Text Editor Overlay (real native input/textarea — 100% highlight, copy/paste & dark-theme safe) */}
        {!isPreviewMode && activeInlineEdit && (() => {
          const popWidth = Math.min(400, Math.max(260, Math.floor((activeInlineEdit.stageWidth - 28) / invScale)));
          const effectivePopWidth = popWidth * invScale;
          const effectivePopHeight = (activeInlineEdit.target.multiline ? 176 : 132) * invScale;
          const clampedLeft = Math.max(
            14,
            Math.min(activeInlineEdit.rect.left, activeInlineEdit.stageWidth - effectivePopWidth - 14)
          );
          const belowTop = activeInlineEdit.rect.top + activeInlineEdit.rect.height + 10 * invScale;
          const placeAbove =
            belowTop + effectivePopHeight > activeInlineEdit.stageHeight &&
            activeInlineEdit.rect.top > effectivePopHeight + 16;
          const popTop = placeAbove
            ? Math.max(12, activeInlineEdit.rect.top - effectivePopHeight - 10 * invScale)
            : belowTop;

          return (
            <>
              <div
                data-cuzmify-canvas-chrome="true"
                className="pointer-events-none absolute z-40 rounded-lg border-2 border-[#3498E3] shadow-[0_0_0_4px_rgba(52,152,227,0.25)]"
                style={{
                  top: activeInlineEdit.rect.top - 4,
                  left: activeInlineEdit.rect.left - 6,
                  width: activeInlineEdit.rect.width + 12,
                  height: activeInlineEdit.rect.height + 8,
                }}
              />
              <form
                data-cuzmify-canvas-chrome="true"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onDoubleClick={(e) => e.stopPropagation()}
                onSubmit={(e) => {
                  e.preventDefault();
                  commitInlineTextEdit(activeInlineEdit);
                }}
                style={{
                  top: popTop,
                  left: clampedLeft,
                  width: popWidth,
                  transform: invScale > 1 ? `scale(${invScale})` : undefined,
                  transformOrigin: 'top left',
                }}
                className="absolute z-50 rounded-2xl bg-white text-slate-900 border border-slate-200/95 shadow-[0_20px_50px_rgba(15,23,42,0.28)] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[#3498E3] shrink-0" />
                    <span className="text-[11px] font-bold text-slate-800 truncate">
                      Edit {activeInlineEdit.target.label}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveInlineEdit(null)}
                    aria-label="Cancel edit"
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {activeInlineEdit.target.multiline ? (
                  <textarea
                    ref={(el) => {
                      inlineInputRef.current = el;
                    }}
                    rows={3}
                    value={activeInlineEdit.draft}
                    onChange={(e) =>
                      setActiveInlineEdit((prev) => (prev ? { ...prev, draft: e.target.value } : null))
                    }
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        setActiveInlineEdit(null);
                      } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        commitInlineTextEdit(activeInlineEdit);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 focus:border-[#0D5771] focus:ring-2 focus:ring-[#3498E3]/25 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none resize-y leading-relaxed"
                  />
                ) : (
                  <input
                    ref={(el) => {
                      inlineInputRef.current = el;
                    }}
                    type="text"
                    value={activeInlineEdit.draft}
                    onChange={(e) =>
                      setActiveInlineEdit((prev) => (prev ? { ...prev, draft: e.target.value } : null))
                    }
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Escape') {
                        e.preventDefault();
                        setActiveInlineEdit(null);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-300 focus:border-[#0D5771] focus:ring-2 focus:ring-[#3498E3]/25 bg-slate-50/70 px-3 py-2 text-sm font-medium text-slate-900 outline-none"
                  />
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400">
                    {activeInlineEdit.target.multiline ? 'Ctrl+Enter to save · Esc to cancel' : 'Enter to save · Esc to cancel'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveInlineEdit(null)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-[#0D5771] hover:bg-[#083D50] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow-xs"
                    >
                      <Check className="w-3 h-3" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              </form>
            </>
          );
        })()}

        {/* Hover Outline (non-intrusive pointer-events-none; badge sits OUTSIDE section bounds) */}
        {!isPreviewMode && !activeInlineEdit && hoveredRect && (!selectedRect || hoveredSection?.key !== selectedSection?.key) && (() => {
          const hoverBelow = hoveredRect.top < 32 * invScale;
          return (
            <div
              data-cuzmify-canvas-chrome="true"
              className="pointer-events-none absolute z-30 border border-dashed border-[#0D5771]/70 bg-[#0D5771]/[0.02] transition-all duration-100"
              style={{
                top: hoveredRect.top,
                left: hoveredRect.left,
                width: hoveredRect.width,
                height: hoveredRect.height,
              }}
            >
              {hoveredSection && (
                <span
                  className="absolute left-0 px-2 py-0.5 rounded-md bg-[#0D5771] text-white text-[10px] font-bold font-mono shadow-xs whitespace-nowrap"
                  style={{
                    ...(hoverBelow ? { top: 'calc(100% + 4px)' } : { bottom: 'calc(100% + 4px)' }),
                    transform: invScale > 1 ? `scale(${invScale})` : undefined,
                    transformOrigin: hoverBelow ? 'top left' : 'bottom left',
                  }}
                >
                  {hoveredSection.label}
                </span>
              )}
            </div>
          );
        })()}

        {/* Selected Section Outline + Floating Action Toolbar (always anchored OUTSIDE the section so it never covers inner elements) */}
        {!isPreviewMode && selectedRect && selectedSection && !activeInlineEdit && (() => {
          const placeBelow = selectedRect.top < 48 * invScale;
          return (
            <div
              data-cuzmify-canvas-chrome="true"
              className="pointer-events-none absolute z-40 border-2 border-[#0D5771] transition-all duration-100"
              style={{
                top: selectedRect.top,
                left: selectedRect.left,
                width: selectedRect.width,
                height: selectedRect.height,
              }}
            >
              {/* Outer left section label + inline tip */}
              <div
                className="absolute left-0 flex items-center gap-1.5"
                style={{
                  ...(placeBelow ? { top: 'calc(100% + 6px)' } : { bottom: 'calc(100% + 6px)' }),
                  transform: invScale > 1 ? `scale(${invScale})` : undefined,
                  transformOrigin: placeBelow ? 'top left' : 'bottom left',
                }}
              >
                <span className="px-2 py-0.5 rounded-md bg-[#0D5771] text-white text-[10px] font-bold font-mono shadow-sm whitespace-nowrap">
                  {selectedSection.label}
                </span>
                <span className="hidden xl:inline-block px-2 py-0.5 rounded-md bg-[#071A24]/85 text-white/90 text-[10px] font-medium backdrop-blur-sm whitespace-nowrap">
                  Double-click text to edit
                </span>
              </div>

              {/* Outer right floating action pill */}
              <div
                className="pointer-events-auto absolute right-0 flex items-center gap-0.5 p-1 rounded-xl bg-[#071A24]/95 text-white shadow-xl border border-white/15 backdrop-blur-md"
                style={{
                  ...(placeBelow ? { top: 'calc(100% + 6px)' } : { bottom: 'calc(100% + 6px)' }),
                  transform: invScale > 1 ? `scale(${invScale})` : undefined,
                  transformOrigin: placeBelow ? 'top right' : 'bottom right',
                }}
              >
              {selectedSection.reorderable && (
                <>
                  <button
                    type="button"
                    disabled={activeRIdx <= 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveSelected(-1);
                    }}
                    title="Move Section Up"
                    className="p-1.5 rounded-lg hover:bg-white/15 disabled:opacity-30 cursor-pointer transition-colors"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={activeRIdx < 0 || activeRIdx >= reorderableSections.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveSelected(1);
                    }}
                    title="Move Section Down"
                    className="p-1.5 rounded-lg hover:bg-white/15 disabled:opacity-30 cursor-pointer transition-colors"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <div className="w-px h-4 bg-white/15 mx-0.5" />
                </>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('cuzmify:open-section-settings'));
                  }
                }}
                title="Open Section Settings"
                className="px-2 py-1 rounded-lg hover:bg-white/15 text-sky-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleTargetSelectedInAi();
                }}
                title="Edit this section with Cuzmify AI"
                className="px-2 py-1 rounded-lg hover:bg-white/15 text-amber-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <MessageSquare className="w-3 h-3" />
                <span>AI</span>
              </button>

              {selectedSection.sectionKey !== 'subpage-hero' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteSelected();
                  }}
                  title="Remove Section (persists cleanly)"
                  className="p-1.5 rounded-lg hover:bg-rose-500/80 text-rose-300 hover:text-white cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              </div>
            </div>
          );
        })()}
        </div>
        </div>
      </div>

      {/* Floating Click-to-Swap Media Bar (pinned cleanly inside outer canvas so horizontal scroll never hides it) */}
      {!isPreviewMode && swapMediaTarget && (
        <div
          data-cuzmify-canvas-chrome="true"
          className="absolute bottom-3 inset-x-3 z-50 mx-auto max-w-[680px] p-3 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-[#0D5771]/10 text-[#0D5771] flex items-center justify-center shrink-0">
                <ImageIcon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">Swap {swapMediaTarget.label}</p>
                <p className="text-[10px] text-slate-500">Upload a new photo or pick from your Media Vault</p>
              </div>
              {(swapMediaTarget.role === 'before_after_before' ||
                swapMediaTarget.role === 'before_after_after') &&
                swapMediaTarget.customSectionId && (
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200 ml-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const nextTarget = resolveBeforeAfterImageTarget(
                          blueprint,
                          swapMediaTarget.customSectionId!,
                          'before'
                        );
                        if (nextTarget) setSwapMediaTarget(nextTarget);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                        swapMediaTarget.role === 'before_after_before'
                          ? 'bg-white text-[#0D5771] shadow-xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      Before
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextTarget = resolveBeforeAfterImageTarget(
                          blueprint,
                          swapMediaTarget.customSectionId!,
                          'after'
                        );
                        if (nextTarget) setSwapMediaTarget(nextTarget);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-all ${
                        swapMediaTarget.role === 'before_after_after'
                          ? 'bg-white text-[#0D5771] shadow-xs'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      After
                    </button>
                  </div>
                )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                ref={swapFileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleSwapFileUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploadingSwap}
                onClick={() => swapFileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-[#0D5771] hover:bg-[#083D50] disabled:opacity-50 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {isUploadingSwap ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="w-3.5 h-3.5" />
                )}
                <span>{isUploadingSwap ? 'Uploading…' : 'Upload New'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSwapMediaTarget(null);
                  setActiveModuleModal('media');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
              >
                All Photos
              </button>
              <button
                type="button"
                onClick={() => setSwapMediaTarget(null)}
                aria-label="Close photo swap bar"
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {vaultImages.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {vaultImages.slice(0, 12).map((asset) => {
                const src = getAssetRenderSource(asset) || asset.url;
                const isCurrent = src === swapMediaTarget.currentSrc;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => handleSwapMediaWithAsset(asset)}
                    title={`Use ${asset.name}`}
                    className={`relative w-12 h-12 rounded-xl overflow-hidden border shrink-0 cursor-pointer transition-all ${
                      isCurrent
                        ? 'border-[#0D5771] ring-2 ring-[#0D5771]/35'
                        : 'border-slate-200 hover:border-[#0D5771]'
                    }`}
                  >
                    <img src={src} alt={asset.name} className="w-full h-full object-cover" />
                    {isCurrent && (
                      <span className="absolute inset-0 bg-[#0D5771]/35 flex items-center justify-center text-white">
                        <Check className="w-4 h-4" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
