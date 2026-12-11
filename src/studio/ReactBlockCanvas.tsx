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
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { BlueprintSiteRenderer } from '@/components/site-renderer/BlueprintSiteRenderer';
import { RESPONSIVE_CORE_CSS } from '@/core/responsive-core';
import { TEMPLATE_ENGINES } from '@/core/template-engines';
import { getAssetRenderSource, isVideoMediaUrl } from '@/core/media-utils';
import { uploadMediaFile } from '@/lib/media-upload';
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
  buildCanonicalPageSections,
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
    const slug = el.getAttribute('data-cuzmify-page-slug') || activePageSlug || '';
    const pg = (blueprint?.pages || []).find((p) => p.slug.toLowerCase() === slug.toLowerCase());
    return {
      key: `subpage-hero:${slug}`,
      sectionKey: 'subpage-hero',
      domId: `subpage-hero:${slug}`,
      label: pg ? `${pg.title} Header` : 'Page Header',
      badge: 'Header',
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
  return {
    top: elRect.top - cRect.top,
    left: elRect.left - cRect.left,
    width: elRect.width,
    height: elRect.height,
  };
}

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
  } = useEditor();

  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const swapFileInputRef = useRef<HTMLInputElement>(null);

  const [selectedEl, setSelectedEl] = useState<HTMLElement | null>(null);
  const [selectedSection, setSelectedSection] = useState<CanonicalSectionItem | null>(null);
  const [selectedRect, setSelectedRect] = useState<OverlayRect | null>(null);

  const [hoveredSection, setHoveredSection] = useState<CanonicalSectionItem | null>(null);
  const [hoveredRect, setHoveredRect] = useState<OverlayRect | null>(null);

  const [editingBanner, setEditingBanner] = useState<string | null>(null);
  const activeEditCleanupRef = useRef<(() => void) | null>(null);

  const [swapMediaTarget, setSwapMediaTarget] = useState<MobileImageTarget | null>(null);
  const [isUploadingSwap, setIsUploadingSwap] = useState(false);
  const [activePageSlug, setActivePageSlug] = useState<string | null>(null);
  const [addingPage, setAddingPage] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState('');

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
    const slug = normalizePageSlug(rawTitle);
    if (!slug) {
      setSaveToast('Choose a different page name (e.g. About, Pricing, Lookbook).');
      setTimeout(() => setSaveToast(null), 2400);
      return;
    }
    const latestBp = JSON.parse(JSON.stringify(service.getBlueprint()));
    const existingPages: BlueprintPage[] = latestBp.pages || [];
    if (existingPages.some((p) => p.slug === slug)) {
      setActivePageSlug(slug);
      setAddingPage(false);
      setNewPageTitle('');
      return;
    }
    const firstImg = (latestBp.mediaVault || [])[0];
    const newPage: BlueprintPage = {
      id: `page-${slug}-${Date.now().toString(36)}`,
      slug,
      title: rawTitle,
      navLabel: rawTitle,
      showInNav: true,
      eyebrow: latestBp.profile?.name || 'Studio',
      subtitle: `Learn more about ${rawTitle.toLowerCase()} at ${latestBp.profile?.name || 'our studio'}.`,
      sections: [
        {
          id: `sec-${slug}-intro`,
          eyebrow: rawTitle,
          title: `${rawTitle} — ${latestBp.profile?.name || 'Our Story'}`,
          subtitle: 'Edit this page with Cuzmify AI or add custom blocks anytime.',
          body: 'Share your story, policies, team, or detailed showcase here. Every page inherits your active theme, navbar, and footer automatically.',
          layout: 'split_feature',
          mediaSide: 'left',
          imageUrl: firstImg ? getAssetRenderSource(firstImg) || firstImg.url : '',
          ctaText: 'Book a Session',
          ctaHref: '#booking',
        },
      ],
      includeBookingForm: true,
    };
    latestBp.pages = [...existingPages, newPage];
    latestBp.updatedAt = new Date().toISOString();
    service.applyExternalBlueprint(latestBp, projectId);
    setActivePageSlug(slug);
    setAddingPage(false);
    setNewPageTitle('');
    setSaveToast(`✓ Added /${slug} page`);
    setTimeout(() => setSaveToast(null), 2400);
    requestAnimationFrame(() => void handleSave(true));
  };

  const handleDeleteSubPage = (slug: string) => {
    if (!service) return;
    const latestBp = JSON.parse(JSON.stringify(service.getBlueprint()));
    latestBp.pages = (latestBp.pages || []).filter((p: BlueprintPage) => p.slug !== slug);
    latestBp.updatedAt = new Date().toISOString();
    service.applyExternalBlueprint(latestBp, projectId);
    if (activePageSlug === slug) setActivePageSlug(null);
    setSaveToast(`Removed /${slug} page`);
    setTimeout(() => setSaveToast(null), 2200);
    requestAnimationFrame(() => void handleSave(true));
  };

  const canonicalSections = useMemo(() => buildCanonicalPageSections(blueprint), [blueprint]);
  const reorderableSections = useMemo(
    () => canonicalSections.filter((s) => s.reorderable),
    [canonicalSections]
  );

  // Inject active template Google Fonts & responsive core CSS cleanly in <head>
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const fontUrl =
      TEMPLATE_ENGINES[templateId]?.googleFontsUrl ||
      TEMPLATE_ENGINES['editorial-atelier'].googleFontsUrl;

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
  }, [templateId]);

  const clearSelection = useCallback(() => {
    setSelectedEl(null);
    setSelectedSection(null);
    setSelectedRect(null);
    setSwapMediaTarget(null);
    service?.setReactSelectedElement(null);
    setSelectedComponent({ type: null, traits: {} });
  }, [service, setSelectedComponent]);

  // Clear selection when entering Live Preview mode
  useEffect(() => {
    if (isPreviewMode) {
      activeEditCleanupRef.current?.();
      clearSelection();
      setHoveredSection(null);
      setHoveredRect(null);
    }
  }, [isPreviewMode, clearSelection]);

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
        target = stage.querySelector<HTMLElement>(`[id="${CSS.escape(detail.domId)}"]`);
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
          traits: { id: target.getAttribute('id') || target.getAttribute('data-cuzmify-slot') || '' },
        });
      }
    };

    window.addEventListener('cuzmify:focus-section', handleFocusSection);
    return () => window.removeEventListener('cuzmify:focus-section', handleFocusSection);
  }, [canonicalSections, activePageSlug, blueprint, service, setSelectedComponent]);

  // Listen for Esc or RightPanel `deselect()` to clear selection cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !editingBanner && selectedEl) {
        clearSelection();
      }
    };
    const onClear = () => clearSelection();
    window.addEventListener('keydown', onKey);
    window.addEventListener('cuzmify:clear-selection', onClear);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('cuzmify:clear-selection', onClear);
    };
  }, [editingBanner, selectedEl, clearSelection]);

  const startInlineTextEdit = useCallback(
    (targetEl: HTMLElement, textTarget: MobileTextTarget) => {
      if (!blueprint || !service) return;
      activeEditCleanupRef.current?.();

      const originalText = targetEl.textContent || '';
      const prevOutline = targetEl.style.outline;
      const prevOutlineOffset = targetEl.style.outlineOffset;
      const prevBorderRadius = targetEl.style.borderRadius;
      const prevBoxShadow = targetEl.style.boxShadow;
      const prevCursor = targetEl.style.cursor;

      targetEl.contentEditable = 'true';
      targetEl.spellcheck = true;
      targetEl.setAttribute('data-cz-inline-editing', 'true');
      targetEl.style.outline = '2px solid #3498E3';
      targetEl.style.outlineOffset = '4px';
      targetEl.style.borderRadius = '6px';
      targetEl.style.boxShadow = '0 0 0 4px rgba(52, 152, 227, 0.22)';
      targetEl.style.cursor = 'text';
      targetEl.focus();

      // Select contents cleanly so vendor can type immediately to replace or press arrows to adjust
      try {
        const range = document.createRange();
        range.selectNodeContents(targetEl);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      } catch {}

      setEditingBanner(
        textTarget.multiline
          ? `Editing "${textTarget.label}" — Click outside or Ctrl+Enter to save · Esc to cancel`
          : `Editing "${textTarget.label}" — Enter to save · Esc to cancel`
      );

      let finished = false;
      const finish = (commit: boolean) => {
        if (finished) return;
        finished = true;
        targetEl.removeEventListener('keydown', onKeyDown);
        targetEl.removeEventListener('blur', onBlur);
        targetEl.removeEventListener('click', onEditClick);
        targetEl.contentEditable = 'false';
        targetEl.removeAttribute('data-cz-inline-editing');
        targetEl.style.outline = prevOutline;
        targetEl.style.outlineOffset = prevOutlineOffset;
        targetEl.style.borderRadius = prevBorderRadius;
        targetEl.style.boxShadow = prevBoxShadow;
        targetEl.style.cursor = prevCursor;
        setEditingBanner(null);
        activeEditCleanupRef.current = null;

        const nextValue = (targetEl.innerText || targetEl.textContent || '').trim();
        if (!commit) {
          targetEl.textContent = originalText;
          return;
        }
        if (nextValue === originalText.trim() || !nextValue) {
          targetEl.textContent = originalText;
          return;
        }

        const latestBp = service.getBlueprint();
        const applied = applyMobileTextEdit(latestBp, textTarget, nextValue);
        if (!applied.changed) {
          targetEl.textContent = originalText;
          setSaveToast('Could not save inline edit here — click AI to edit this block.');
          setTimeout(() => setSaveToast(null), 2600);
          return;
        }
        service.applyExternalBlueprint(applied.blueprint, projectId);
        setSaveToast(`✓ ${applied.summary || `Updated ${textTarget.label}`}`);
        setTimeout(() => setSaveToast(null), 2200);
        requestAnimationFrame(() => void handleSave(true));
      };

      const onKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          ev.stopPropagation();
          finish(false);
        } else if (ev.key === 'Enter' && (!textTarget.multiline || ev.metaKey || ev.ctrlKey)) {
          ev.preventDefault();
          ev.stopPropagation();
          finish(true);
        }
      };

      const onEditClick = (ev: MouseEvent) => {
        ev.stopPropagation();
      };

      const onBlur = () => finish(true);

      targetEl.addEventListener('keydown', onKeyDown);
      targetEl.addEventListener('blur', onBlur);
      targetEl.addEventListener('click', onEditClick);
      activeEditCleanupRef.current = () => finish(false);
    },
    [blueprint, service, projectId, handleSave, setSaveToast]
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPreviewMode || editingBanner || !stageRef.current) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-cuzmify-canvas-chrome="true"]')) return;
    const secEl = findSectionElement(target, stageRef.current);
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
    setHoveredSection(null);
    setHoveredRect(null);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPreviewMode || editingBanner || !stageRef.current || !blueprint) return;
    const rawTarget = e.target as HTMLElement | null;
    if (!rawTarget || rawTarget.closest('[data-cuzmify-canvas-chrome="true"]')) return;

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
        },
      });
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isPreviewMode || !blueprint || !stageRef.current) return;
    const rawTarget = e.target as HTMLElement | null;
    if (!rawTarget || rawTarget.closest('[data-cuzmify-canvas-chrome="true"]')) return;
    if (rawTarget.closest('[data-cz-inline-editing="true"]')) return;

    const point = { clientX: e.clientX, clientY: e.clientY };
    const resolved = resolveEditableTextAction(rawTarget, blueprint, templateId, point);
    if (resolved) {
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
    service.moveCanonicalSection(selectedSection.key, target.key);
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
        const created = service.addMediaAsset({
          url,
          thumbnailUrl: isVid ? undefined : url,
          name: cleanName,
          type: swapMediaTarget.role === 'hero' ? 'hero' : isVid ? 'video' : 'gallery',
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

  const viewportWidthClass =
    breakpoint === 'mobile'
      ? 'w-[390px] max-w-full mx-auto shadow-[0_12px_40px_rgba(15,23,42,0.16)] rounded-b-2xl border-x border-slate-200'
      : breakpoint === 'tablet'
        ? 'w-[768px] max-w-full mx-auto shadow-[0_12px_40px_rgba(15,23,42,0.12)] rounded-b-2xl border-x border-slate-200'
        : 'w-full';

  const vaultImages = (blueprint?.mediaVault || []).filter((m) => {
    const src = getAssetRenderSource(m) || m.url;
    return Boolean(src);
  });

  if (!blueprint) return null;

  return (
    <div
      ref={scrollWrapRef}
      className="relative flex-1 w-full h-full overflow-y-auto overflow-x-hidden bg-[#E2E8F0]/55"
    >
      {/* Compact Multi-Page Switcher Bar */}
      <div
        data-cuzmify-canvas-chrome="true"
        className="sticky top-0 z-40 px-3 py-1.5 bg-white/92 backdrop-blur-md border-b border-slate-200/90 flex items-center justify-between gap-2"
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

        {!isPreviewMode && (
          <div className="shrink-0">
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

      {/* Inline Editing Floating Status Pill */}
      {editingBanner && (
        <div
          data-cuzmify-canvas-chrome="true"
          className="sticky top-2 z-50 mx-auto w-fit px-3.5 py-1.5 rounded-full bg-[#071A24] text-white text-[11px] font-semibold shadow-lg border border-white/15 flex items-center gap-2"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>{editingBanner}</span>
        </div>
      )}

      {/* Responsive Viewport Frame (transform traps any fixed-position injected elements inside canvas) */}
      <div
        ref={stageRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleCanvasClick}
        onDoubleClick={handleCanvasDoubleClick}
        style={{ transform: 'translateZ(0)', contain: 'layout' }}
        className={`relative min-h-full transition-[width] duration-200 bg-white overflow-x-clip ${!isPreviewMode ? 'cz-desktop-editable-stage' : ''} ${viewportWidthClass}`}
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
        <BlueprintSiteRenderer
          blueprint={blueprint}
          templateId={templateId}
          siteId={projectId}
          enableTelemetry={false}
          studioEditable={!isPreviewMode}
          activePageSlug={activePageSlug}
        />

        {/* Hover Outline (non-intrusive pointer-events-none) */}
        {!isPreviewMode && hoveredRect && (!selectedRect || hoveredSection?.key !== selectedSection?.key) && (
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
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#0D5771] text-white text-[10px] font-bold font-mono shadow-xs">
                {hoveredSection.label}
              </span>
            )}
          </div>
        )}

        {/* Selected Section Outline + Floating Framer-Style Action Toolbar */}
        {!isPreviewMode && selectedRect && selectedSection && !editingBanner && (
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
            {/* Top-left section label + inline tip */}
            <div className="absolute top-2 left-2 flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-[#0D5771] text-white text-[10px] font-bold font-mono shadow-sm">
                {selectedSection.label}
              </span>
              <span className="hidden xl:inline-block px-2 py-0.5 rounded-md bg-[#071A24]/85 text-white/90 text-[10px] font-medium backdrop-blur-sm">
                Double-click text to edit
              </span>
            </div>

            {/* Top-right floating action pill */}
            <div className="pointer-events-auto absolute top-2 right-2 flex items-center gap-0.5 p-1 rounded-xl bg-[#071A24]/95 text-white shadow-xl border border-white/15 backdrop-blur-md">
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
        )}
      </div>

      {/* Floating Click-to-Swap Media Bar (when user clicks a Hero, Gallery, or Service photo) */}
      {!isPreviewMode && swapMediaTarget && (
        <div
          data-cuzmify-canvas-chrome="true"
          className="sticky bottom-3 z-50 mx-auto w-[calc(100%-24px)] max-w-[680px] p-3 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl space-y-2.5"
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
