'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Instagram,
  Scissors,
  Phone,
  CheckCircle2,
  Lock,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  X,
  Image as ImageIcon,
  UploadCloud,
  Type,
  Check,
  Loader2,
  Crosshair,
  Copy,
  ArrowUp,
  ArrowDown,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { CuzmifyAiIcon } from '@/components/ui/CuzmifyLogo';
import { useEditor } from './engine/EditorContext';
import { StudioLoader } from './StudioLoader';
import { resolveTemplateEngineId, TEMPLATE_ENGINES, TEMPLATE_ENGINE_LIST } from '@/core/template-engines';
import { createDefaultBlueprint, type BusinessBlueprint, type MediaVaultAsset } from '@/core/blueprint-schema';
import { BlueprintSiteRenderer } from '@/components/site-renderer/BlueprintSiteRenderer';
import {
  getAssetPosterUrl,
  getAssetRenderSource,
  isVideoMediaUrl,
  resolveAssetMediaKind,
} from '@/core/media-utils';
import { uploadMediaFile } from '@/lib/media-upload';
import {
  applyMobileImageReplacement,
  applyMobileTextEdit,
  findEditableMobileTextElement,
  resolveBeforeAfterImageTarget,
  resolveEditableTextAction,
  resolveMobileImageTarget,
  resolveMobileTextTarget,
  type MobileImageTarget,
  type MobileTextTarget,
} from './mobile-preview-edit';
import {
  buildElementSnapshotFromDom,
  copyTextToClipboard,
  formatMcpElementReference,
  type CapturedElementSnapshot,
} from './mcp-target-clipboard';
import { AIPanel, type AIPanelAppliedPayload } from './ai/AIPanel';
import { buildCanonicalPageSections, type CanonicalSectionItem } from './sections-catalog';

/**
 * Memoized canonical React site renderer so local modal/drawer/input state updates never re-render preview nodes.
 */
const MemoizedMobileSiteRenderer = React.memo(function MemoizedMobileSiteRenderer({
  blueprint,
  templateId,
  siteId,
  activePageSlug = null,
  animate = false,
  className,
  rootRef,
  onClick,
  onDoubleClick,
  onTouchStart,
  onTouchEnd,
}: {
  blueprint: BusinessBlueprint;
  templateId: string;
  siteId: string;
  activePageSlug?: string | null;
  animate?: boolean;
  className: string;
  rootRef?: React.RefObject<HTMLDivElement | null>;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onDoubleClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onTouchStart?: (e: React.TouchEvent<HTMLDivElement>) => void;
  onTouchEnd?: (e: React.TouchEvent<HTMLDivElement>) => void;
}) {
  const internalRef = useRef<HTMLDivElement | null>(null);

  const assignRef = (node: HTMLDivElement | null) => {
    internalRef.current = node;
    if (rootRef) {
      rootRef.current = node;
    }
  };

  // Ensure mobile browsers / iOS Safari auto-start muted inline video loops
  React.useEffect(() => {
    const container = internalRef.current;
    if (!container) return;
    const videos = Array.from(container.querySelectorAll('video'));
    const cleanups: Array<() => void> = [];
    for (const v of videos) {
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.loop = true;
      v.autoplay = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('webkit-playsinline', '');
      const tryPlay = () => {
        if (v.paused) void v.play().catch(() => {});
      };
      tryPlay();
      v.addEventListener('loadeddata', tryPlay);
      cleanups.push(() => v.removeEventListener('loadeddata', tryPlay));
    }
    return () => cleanups.forEach((fn) => fn());
  }, [blueprint, templateId]);

  return (
    <div
      ref={assignRef}
      className={className}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onSubmit={(e) => {
        if (!animate) e.preventDefault();
      }}
    >
      <BlueprintSiteRenderer
        blueprint={blueprint}
        templateId={templateId}
        siteId={siteId}
        enableTelemetry={false}
        animate={animate}
        studioEditable={!animate}
        activePageSlug={activePageSlug}
      />
    </div>
  );
});

/**
 * Touch-safe, 60fps Mobile Owner Studio (<1024px).
 * Supports direct 1-tap image swapping from the Media Vault (or phone upload),
 * double-tap inline text editing, AND 1-tap "Copy Element for MCP" for any div/img/text/section.
 */
export function MobilePreviewPane() {
  const {
    blueprint,
    businessName,
    projectId,
    templateId,
    nicheId,
    isPreviewMode,
    isHydratingSite,
    isRefreshing,
    activeModuleModal,
    service,
    handleTemplateSwitch,
    handleSave,
    handleRefreshSite,
    setActiveModuleModal,
    setSaveToast,
    setTargetElement,
  } = useEditor();

  const [checklistCollapsed, setChecklistCollapsed] = useState(false);
  const [activePageSlug, setActivePageSlug] = useState<string | null>(null);
  const [mobileAiOpen, setMobileAiOpen] = useState(false);
  const [mobileAiBanner, setMobileAiBanner] = useState<AIPanelAppliedPayload | null>(null);
  const aiSheetTouchStartYRef = useRef<number | null>(null);
  const aiAutoCloseTimerRef = useRef<number | null>(null);
  const aiBannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (aiAutoCloseTimerRef.current) window.clearTimeout(aiAutoCloseTimerRef.current);
      if (aiBannerTimerRef.current) window.clearTimeout(aiBannerTimerRef.current);
    };
  }, []);

  const handleMobileAiApplied = (payload: AIPanelAppliedPayload) => {
    if (aiAutoCloseTimerRef.current) window.clearTimeout(aiAutoCloseTimerRef.current);
    if (aiBannerTimerRef.current) window.clearTimeout(aiBannerTimerRef.current);
    setMobileAiBanner(payload);

    // Smoothly auto-collapse the AI sheet so the user immediately sees their updated site live
    aiAutoCloseTimerRef.current = window.setTimeout(() => {
      setMobileAiOpen(false);
    }, 1050);

    // Keep the quick Undo / Reply pill visible above the dock for 8 seconds
    aiBannerTimerRef.current = window.setTimeout(() => {
      setMobileAiBanner(null);
    }, 8500);
  };

  // Mobile quick-edit sheets
  const [activeImageTarget, setActiveImageTarget] = useState<MobileImageTarget | null>(null);
  const [activeImageEl, setActiveImageEl] = useState<HTMLElement | null>(null);
  const [activeTextTarget, setActiveTextTarget] = useState<MobileTextTarget | null>(null);
  const [activeTextEl, setActiveTextEl] = useState<HTMLElement | null>(null);
  const [textDraft, setTextDraft] = useState('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Direct mobile tap-to-select section bar (mirrors Desktop Studio's click-to-select toolbar)
  const [selectedMobileSection, setSelectedMobileSection] = useState<CanonicalSectionItem | null>(null);
  const selectedMobileSectionElRef = useRef<HTMLElement | null>(null);

  // Mobile Pick-to-Copy Element mode (for copying ANY div, section, button, img, or text for external MCP agents)
  const [pickToCopyMode, setPickToCopyMode] = useState(false);
  const [pickedDomEl, setPickedDomEl] = useState<HTMLElement | null>(null);
  const [pickedSnapshot, setPickedSnapshot] = useState<CapturedElementSnapshot | null>(null);
  const [copiedBanner, setCopiedBanner] = useState(false);

  const previewRootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastTapRef = useRef<{ el: HTMLElement | null; time: number }>({ el: null, time: 0 });
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTouchTapRef = useRef<{ el: HTMLElement | null; x: number; y: number; time: number }>({
    el: null,
    x: 0,
    y: 0,
    time: 0,
  });
  const lastTouchEditOpenedAtRef = useRef<number>(0);

  const activeBp = useMemo(() => {
    if (blueprint) return blueprint;
    return createDefaultBlueprint({ name: businessName, templateId, nicheId });
  }, [blueprint, businessName, templateId, nicheId]);

  const lastRenderedBpRef = useRef<{ bp: BusinessBlueprint; tplId: string } | null>(null);
  const isCoveredByModal = Boolean(activeModuleModal);

  const resolvedTplId = resolveTemplateEngineId(templateId || activeBp.templateId);
  const renderSnapshot = useMemo(() => {
    // When full-screen modal covers the mobile preview, defer re-rendering until user returns.
    if (isCoveredByModal && lastRenderedBpRef.current) {
      return lastRenderedBpRef.current;
    }
    const next = { bp: activeBp, tplId: resolvedTplId };
    lastRenderedBpRef.current = next;
    return next;
  }, [activeBp, resolvedTplId, isCoveredByModal]);

  const mediaVault = activeBp.mediaVault || [];
  const vaultAssets = mediaVault.filter((m) => Boolean(getAssetRenderSource(m)));
  const mediaCount = mediaVault.length;
  const serviceCount = activeBp.modules?.services?.items?.length || 0;
  const hasWhatsapp = Boolean((activeBp.modules?.whatsapp?.phoneNumber || activeBp.profile?.whatsapp || '').trim());
  const doneSteps = [mediaCount > 0, serviceCount > 0, hasWhatsapp].filter(Boolean).length;
  const allReady = doneSteps === 3;

  const cleanSlug = (businessName || 'studio').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 28) || 'studio';
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  const previewDomainLabel = rootDomain ? `${cleanSlug}.${rootDomain}` : `cuzmify.vercel.app/s/${cleanSlug}`;
  const fontUrl = TEMPLATE_ENGINES[resolvedTplId]?.googleFontsUrl;

  const clearPickedHighlight = (el?: HTMLElement | null) => {
    const target = el ?? pickedDomEl;
    if (target) target.removeAttribute('data-cz-mobile-picked');
  };

  const selectElementForCopy = (el: HTMLElement) => {
    clearPickedHighlight();
    el.setAttribute('data-cz-mobile-picked', 'true');
    setPickedDomEl(el);
    setPickedSnapshot(
      buildElementSnapshotFromDom(el, {
        siteId: projectId,
        blueprint: activeBp,
        viewport: 'mobile',
      })
    );
    setCopiedBanner(false);
  };

  const copyDomElementToClipboard = async (el: HTMLElement | null) => {
    if (!el) return;
    const snap = buildElementSnapshotFromDom(el, {
      siteId: projectId,
      blueprint: activeBp,
      viewport: 'mobile',
    });
    const ok = await copyTextToClipboard(formatMcpElementReference(snap));
    if (ok) {
      setCopiedBanner(true);
      setSaveToast(`📋 Copied <${snap.tagName}> — paste into ChatGPT or Claude`);
      setTimeout(() => setCopiedBanner(false), 1800);
      setTimeout(() => setSaveToast(null), 2600);
    }
  };

  const targetDomElementInAiChat = (el: HTMLElement | null) => {
    if (!el) return;
    const snap = buildElementSnapshotFromDom(el, {
      siteId: projectId,
      blueprint: activeBp,
      viewport: 'mobile',
    });
    setTargetElement({
      id: snap.id,
      tagName: snap.tagName,
      text: snap.text,
      classes: snap.classes,
      htmlSnippet: snap.htmlSnippet,
    });
    clearPickedHighlight();
    setPickToCopyMode(false);
    setPickedDomEl(null);
    setPickedSnapshot(null);
    setActiveImageTarget(null);
    setActiveImageEl(null);
    setActiveTextTarget(null);
    setActiveTextEl(null);
    setMobileAiOpen(true);
  };

  const commitBlueprintUpdate = (nextBp: typeof activeBp, toastMsg: string) => {
    if (!service) return;
    const syncedBp = { ...nextBp, templateId };
    service.applyExternalBlueprint(syncedBp, projectId);
    void handleSave(true);
    setSaveToast(`✓ ${toastMsg}`);
    setTimeout(() => setSaveToast(null), 2400);
  };

  const openTextEditorForElement = (rawEl: HTMLElement, point?: { clientX: number; clientY: number }) => {
    const resolved = resolveEditableTextAction(rawEl, activeBp, templateId, point);
    if (!resolved) return;
    lastTouchEditOpenedAtRef.current = Date.now();
    setActiveImageTarget(null);
    setActiveImageEl(null);
    setActiveTextEl(resolved.targetEl);
    setActiveTextTarget(resolved.target);
    setTextDraft(resolved.target.value);
  };

  const findClickedImage = (target: HTMLElement): HTMLImageElement | HTMLVideoElement | null => {
    if (target.tagName === 'IMG' || target.tagName === 'VIDEO') {
      return target as HTMLImageElement | HTMLVideoElement;
    }
    const mediaChild = target.querySelector('img, video');
    if (mediaChild && target.children.length <= 2) {
      return mediaChild as HTMLImageElement | HTMLVideoElement;
    }
    return null;
  };

  const clearSelectedMobileSection = () => {
    const prev = selectedMobileSectionElRef.current;
    if (prev) {
      prev.style.outline = '';
      prev.style.outlineOffset = '';
      selectedMobileSectionElRef.current = null;
    }
    setSelectedMobileSection(null);
  };

  const resolveMobileCanonicalSection = (rawEl: HTMLElement): { secEl: HTMLElement; item: CanonicalSectionItem } | null => {
    const secEl = rawEl.closest<HTMLElement>(
      'section[data-cuzmify-type], nav[data-cuzmify-type], footer[data-cuzmify-type], [data-cuzmify-slot]'
    );
    if (!secEl || !previewRootRef.current?.contains(secEl)) return null;

    const rawType = secEl.getAttribute('data-cuzmify-type') || '';
    const rawSlot = secEl.getAttribute('data-cuzmify-slot') || '';
    const secId = secEl.getAttribute('id') || '';

    // Check sub-page sections when browsing a sub-page
    if (activePageSlug) {
      const pg = (activeBp.pages || []).find((p) => p.slug === activePageSlug);
      if (pg) {
        if (rawType === 'subpage-hero' || secId === 'subpage-hero') {
          return {
            secEl,
            item: {
              key: `subpage-hero:${pg.slug}`,
              sectionKey: 'subpage-hero',
              domId: 'subpage-hero',
              label: `${pg.title || pg.slug} Header`,
              badge: 'Page',
              reorderable: false,
            },
          };
        }
        if (rawType === 'custom-section' && secId) {
          const subSec = (pg.sections || []).find((s) => s.id === secId);
          if (subSec) {
            return {
              secEl,
              item: {
                key: `custom:${subSec.id}`,
                sectionKey: 'custom',
                customSectionId: subSec.id,
                domId: subSec.id,
                label: subSec.title || 'Page Section',
                badge: subSec.layout.replace(/_/g, ' '),
                reorderable: false,
              },
            };
          }
        }
      }
    }

    const sections = buildCanonicalPageSections(activeBp);
    if (rawType === 'custom-section' && secId) {
      const match = sections.find((s) => s.customSectionId === secId || s.domId === secId);
      if (match) return { secEl, item: match };
    }
    if (rawSlot && (!rawType || rawType === 'slot')) {
      const match = sections.find((s) => s.slotId === rawSlot);
      if (match) return { secEl, item: match };
    }
    const mappedKey = rawType === 'gallery' ? 'portfolio' : rawType;
    const byKey = sections.find((s) => s.sectionKey === mappedKey);
    if (byKey) return { secEl, item: byKey };
    return null;
  };

  const selectMobileSectionFromElement = (rawEl: HTMLElement) => {
    const resolved = resolveMobileCanonicalSection(rawEl);
    if (!resolved) {
      clearSelectedMobileSection();
      return;
    }
    if (selectedMobileSectionElRef.current && selectedMobileSectionElRef.current !== resolved.secEl) {
      selectedMobileSectionElRef.current.style.outline = '';
      selectedMobileSectionElRef.current.style.outlineOffset = '';
    }
    resolved.secEl.style.outline = '2px solid #0D5771';
    resolved.secEl.style.outlineOffset = '-2px';
    selectedMobileSectionElRef.current = resolved.secEl;
    setSelectedMobileSection(resolved.item);
  };

  useEffect(() => {
    if (isPreviewMode || pickToCopyMode || activeModuleModal) {
      clearSelectedMobileSection();
    }
  }, [isPreviewMode, pickToCopyMode, activeModuleModal, activePageSlug]);

  const handlePreviewTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
  };

  const handlePreviewTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || pickToCopyMode || e.changedTouches.length !== 1) return;

    const t = e.changedTouches[0];
    const moved = Math.hypot(t.clientX - start.x, t.clientY - start.y);
    const heldMs = Date.now() - start.time;
    // Ignore scroll pans or long-presses
    if (moved > 14 || heldMs > 400) return;

    const hitEl =
      (typeof document !== 'undefined'
        ? (document.elementFromPoint(t.clientX, t.clientY) as HTMLElement | null)
        : null) || (e.target as HTMLElement | null);
    if (!hitEl || !previewRootRef.current?.contains(hitEl)) return;
    if (hitEl.closest('input, select, textarea')) return;
    if (findClickedImage(hitEl)) return;

    const point = { clientX: t.clientX, clientY: t.clientY };
    const fieldEl = findEditableMobileTextElement(hitEl, point);
    if (!fieldEl) return;

    const now = Date.now();
    const prev = lastTouchTapRef.current;
    const dt = now - prev.time;
    const tapDist = Math.hypot(t.clientX - prev.x, t.clientY - prev.y);

    if (dt >= 35 && dt <= 550 && (prev.el === fieldEl || tapDist <= 28)) {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      lastTouchTapRef.current = { el: null, x: 0, y: 0, time: 0 };
      lastTapRef.current = { el: null, time: 0 };
      lastTouchEditOpenedAtRef.current = now;
      clearSelectedMobileSection();
      openTextEditorForElement(fieldEl, point);
    } else {
      lastTouchTapRef.current = { el: fieldEl, x: t.clientX, y: t.clientY, time: now };
    }
  };

  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rawTarget = e.target as HTMLElement | null;
    if (!rawTarget) return;

    if (rawTarget.closest('a, button, form')) {
      e.preventDefault();
    }

    if (Date.now() - lastTouchEditOpenedAtRef.current < 600) {
      return;
    }

    // Pick-to-Copy mode: tapping ANY element (div, section, img, button, h1, span) selects it to copy for MCP
    if (pickToCopyMode) {
      e.stopPropagation();
      if (previewRootRef.current && rawTarget !== previewRootRef.current) {
        selectElementForCopy(rawTarget);
      }
      return;
    }

    // Tapping a multi-page nav link switches preview page seamlessly inside Mobile Studio
    const navPageLink = rawTarget.closest<HTMLElement>('a[data-cuzmify-page-slug]');
    if (navPageLink) {
      e.preventDefault();
      e.stopPropagation();
      const targetSlug = navPageLink.getAttribute('data-cuzmify-page-slug') || '';
      setActivePageSlug(targetSlug || null);
      return;
    }

    // Tapping Brand Logo opens Logo & Socials module directly
    if (rawTarget.closest('[data-cuzmify-img-role="logo"]')) {
      e.stopPropagation();
      setActiveModuleModal('socials');
      return;
    }

    // Tapping explicit media swap buttons ("Change Before", "Change After", or empty split media CTA) opens the swapper
    const mediaButtonTrigger = rawTarget.closest<HTMLElement>(
      'button[data-cuzmify-img-role]'
    );
    if (mediaButtonTrigger) {
      e.preventDefault();
      e.stopPropagation();
      const target = resolveMobileImageTarget(mediaButtonTrigger, activeBp);
      setActiveTextTarget(null);
      setActiveTextEl(null);
      setActiveImageEl(mediaButtonTrigger);
      setActiveImageTarget(target);
      return;
    }

    if (rawTarget.closest('input, select, textarea')) return;

    // 1. Single-tap on an image or video opens the Vault media swap sheet immediately
    const imgEl = findClickedImage(rawTarget);
    if (imgEl) {
      e.preventDefault();
      e.stopPropagation();
      clearSelectedMobileSection();
      const target = resolveMobileImageTarget(imgEl, activeBp);
      setActiveTextTarget(null);
      setActiveTextEl(null);
      setActiveImageEl(imgEl);
      setActiveImageTarget(target);
      return;
    }

    // 2. Click double-tap detection (<500ms on same editable element) + direct tap-to-select section toolbar
    const point = { clientX: e.clientX, clientY: e.clientY };
    const fieldEl = findEditableMobileTextElement(rawTarget, point);
    if (fieldEl) {
      const now = Date.now();
      const isSameField = lastTapRef.current.el === fieldEl;
      const withinWindow = now - lastTapRef.current.time <= 500;

      if (isSameField && withinWindow) {
        lastTapRef.current = { el: null, time: 0 };
        e.stopPropagation();
        clearSelectedMobileSection();
        openTextEditorForElement(fieldEl, point);
        return;
      }
      lastTapRef.current = { el: fieldEl, time: now };
    }

    // Single-tap anywhere inside a section highlights it & reveals the floating Section Settings / AI / Reorder bar
    selectMobileSectionFromElement(rawTarget);
  };

  const handlePreviewDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (pickToCopyMode) return;
    const rawTarget = e.target as HTMLElement | null;
    if (!rawTarget || rawTarget.tagName === 'IMG' || rawTarget.tagName === 'VIDEO') return;
    if (rawTarget.closest('a, button')) e.preventDefault();
    const point = { clientX: e.clientX, clientY: e.clientY };
    const fieldEl = findEditableMobileTextElement(rawTarget, point);
    if (!fieldEl) return;
    lastTapRef.current = { el: null, time: 0 };
    openTextEditorForElement(fieldEl, point);
  };

  const handleStepToParent = () => {
    if (!pickedDomEl || !previewRootRef.current) return;
    const parent = pickedDomEl.parentElement;
    if (parent && parent !== previewRootRef.current && previewRootRef.current.contains(parent)) {
      selectElementForCopy(parent);
    }
  };

  const handlePickVaultAsset = (asset: MediaVaultAsset) => {
    if (!activeImageTarget) return;
    const { blueprint: nextBp, summary } = applyMobileImageReplacement(activeBp, activeImageTarget, asset);
    commitBlueprintUpdate(nextBp, summary);
    setActiveImageTarget(null);
    setActiveImageEl(null);
  };

  const handleUploadNewPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeImageTarget) return;
    if (file.size > 25 * 1024 * 1024) {
      alert('Media file exceeds 25MB. Please pick a smaller image or video.');
      return;
    }

    setIsUploadingPhoto(true);
    try {
      const isVideo = file.type.startsWith('video/');
      const { url: uploadedUrl } = await uploadMediaFile(file, { maxDimension: 1280, quality: 0.82 });
      const rawName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ').trim();
      const defaultName = isVideo ? 'Uploaded Video' : 'Uploaded Photo';
      const cleanName = rawName ? rawName.charAt(0).toUpperCase() + rawName.slice(1) : defaultName;
      const uploadedAsset: MediaVaultAsset = {
        id: `mv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        url: uploadedUrl,
        thumbnailUrl: isVideo ? undefined : uploadedUrl,
        name: cleanName,
        type:
          activeImageTarget.role === 'hero'
            ? 'hero'
            : isVideo
              ? 'video'
              : activeImageTarget.role === 'service'
                ? 'service'
                : 'gallery',
        mediaKind: isVideo ? 'video' : 'image',
        mimeType: file.type || undefined,
        source: 'upload',
        addedAt: new Date().toISOString(),
      };
      const { blueprint: nextBp, summary } = applyMobileImageReplacement(activeBp, activeImageTarget, uploadedAsset);
      commitBlueprintUpdate(nextBp, summary);
      setActiveImageTarget(null);
      setActiveImageEl(null);
    } catch {
      alert('Could not process media file.');
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveTextEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTextTarget) return;
    const { blueprint: nextBp, summary, changed } = applyMobileTextEdit(activeBp, activeTextTarget, textDraft);
    if (!changed) {
      setSaveToast('Could not save inline edit here — use AI to edit this block.');
      setTimeout(() => setSaveToast(null), 2600);
    } else {
      commitBlueprintUpdate(nextBp, summary);
    }
    setActiveTextTarget(null);
    setActiveTextEl(null);
  };

  const pickedImgChild = pickedDomEl ? findClickedImage(pickedDomEl) : null;
  const pickedEditableField = pickedDomEl ? resolveMobileTextTarget(pickedDomEl, activeBp, templateId) : null;

  // Full-screen interactive Live Preview on Mobile when bottom "Preview" button is tapped
  if (isPreviewMode) {
    return (
      <div className="flex-1 flex flex-col overflow-hidden bg-white lg:hidden">
        {fontUrl && <link rel="stylesheet" href={fontUrl} />}
        {isHydratingSite || !blueprint ? (
          <StudioLoader
            title="Initializing Cuzmify Studio"
            subtitle="Loading your live mobile preview…"
            className="flex-1 min-h-[360px]"
          />
        ) : (
          <MemoizedMobileSiteRenderer
            blueprint={renderSnapshot.bp}
            templateId={renderSnapshot.tplId}
            siteId={projectId}
            activePageSlug={activePageSlug}
            animate
            className="flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain"
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#F1F5F9] lg:hidden">
      {fontUrl && <link rel="stylesheet" href={fontUrl} />}

      {/* 1. Dedicated Mobile Style Switcher + AI Assistant Trigger */}
      <div className="bg-white border-b border-slate-200 px-3 py-2 shrink-0 flex items-center gap-2">
        <div
          data-tour="style-switcher"
          className="flex-1 grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/70"
        >
          {TEMPLATE_ENGINE_LIST.map((tpl) => {
            const isSelected = templateId === tpl.id;
            const shortName =
              tpl.id === 'editorial-atelier' ? 'Editorial' : tpl.id === 'noir-showcase' ? 'Noir' : 'Modern';
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleTemplateSwitch(tpl.id)}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  isSelected ? 'bg-white text-[#0D5771] shadow-2xs' : 'text-slate-600'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                  style={{ backgroundColor: tpl.swatches[0] === '#09090B' ? '#09090B' : tpl.swatches[2] }}
                />
                <span className="truncate">{shortName}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          data-tour="ai-trigger"
          onClick={() => setMobileAiOpen(!mobileAiOpen)}
          className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 transition-all cursor-pointer border ${
            mobileAiOpen
              ? 'bg-[#0D5771] text-white border-[#0D5771]'
              : 'bg-[#0D5771]/8 text-[#0D5771] border-[#0D5771]/20'
          }`}
          title="Open AI Website Assistant"
        >
          <CuzmifyAiIcon className="w-4 h-4" />
          <span>AI</span>
        </button>
      </div>

      {/* Mobile AI Frosted Bottom Sheet (Auto-collapses on edit to reveal live site) */}
      {mobileAiOpen && (
        <div
          className="lg:hidden fixed inset-0 z-[95] flex flex-col justify-end bg-slate-950/45 backdrop-blur-[2px] animate-in fade-in duration-150"
          onClick={() => {
            if (aiAutoCloseTimerRef.current) window.clearTimeout(aiAutoCloseTimerRef.current);
            setMobileAiOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Cuzmify AI Assistant"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => {
              aiSheetTouchStartYRef.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              if (aiSheetTouchStartYRef.current === null) return;
              const delta = (e.changedTouches[0]?.clientY ?? 0) - aiSheetTouchStartYRef.current;
              aiSheetTouchStartYRef.current = null;
              if (delta > 75) {
                if (aiAutoCloseTimerRef.current) window.clearTimeout(aiAutoCloseTimerRef.current);
                setMobileAiOpen(false);
              }
            }}
            className="w-full h-[78dvh] max-h-[680px] bg-white rounded-t-[28px] shadow-[0_-16px_50px_rgba(15,23,42,0.28)] border-t border-slate-200 flex flex-col overflow-hidden"
          >
            {/* Tactile Drag Handle */}
            <div className="pt-2.5 pb-1 bg-gradient-to-r from-[#F8FAFC] via-white to-[#F0F9FF]/60 shrink-0 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300" />
            </div>

            <div className="flex-1 min-h-0 flex flex-col">
              <AIPanel
                variant="mobile"
                onRequestClose={() => {
                  if (aiAutoCloseTimerRef.current) window.clearTimeout(aiAutoCloseTimerRef.current);
                  setMobileAiOpen(false);
                }}
                onChangesApplied={handleMobileAiApplied}
              />
            </div>
          </div>
        </div>
      )}

      {/* Floating Post-AI Result Pill (Shows live confirmation + 1-tap Undo & Reply above mobile dock) */}
      {!mobileAiOpen && mobileAiBanner && (
        <div className="lg:hidden fixed bottom-[76px] inset-x-3 z-[68] flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#071A24]/95 text-white border border-sky-400/30 shadow-[0_12px_36px_rgba(2,6,23,0.45)] backdrop-blur-md animate-in fade-in duration-200">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-semibold truncate">{mobileAiBanner.summary}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                mobileAiBanner.undo();
                setMobileAiBanner(null);
              }}
              className="px-2.5 py-1 rounded-xl bg-white/12 hover:bg-white/20 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileAiBanner(null);
                setMobileAiOpen(true);
              }}
              className="px-2.5 py-1 rounded-xl bg-sky-400 text-[#04131B] text-[11px] font-extrabold cursor-pointer"
            >
              Reply
            </button>
            <button
              type="button"
              onClick={() => setMobileAiBanner(null)}
              aria-label="Dismiss notice"
              className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Workspace Body */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain p-3 space-y-3">
        {/* 2. Guided Setup Card (only once hydrated so 0/3 never flashes over ready sites) */}
        {!isHydratingSite && blueprint && !allReady && (
          <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-2.5">
            <button
              type="button"
              onClick={() => setChecklistCollapsed(!checklistCollapsed)}
              className="w-full flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#0F172A] font-display">
                  Quick Website Setup
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#0D5771]/10 text-[#0D5771] text-[10px] font-mono font-bold">
                  {doneSteps}/3 ready
                </span>
              </div>
              {checklistCollapsed ? (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {!checklistCollapsed && (
              <div className="grid grid-cols-3 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => setActiveModuleModal('media')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    mediaCount > 0
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <Instagram className="w-4 h-4 text-pink-600" />
                    {mediaCount > 0 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                  </div>
                  <span className="text-xs font-bold block leading-tight">
                    {mediaCount > 0 ? `${mediaCount} Photos` : 'Add Photos'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModuleModal('services')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    serviceCount > 0
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <Scissors className="w-4 h-4 text-amber-600" />
                    {serviceCount > 0 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                  </div>
                  <span className="text-xs font-bold block leading-tight">
                    {serviceCount > 0 ? `${serviceCount} Packages` : 'Add Rates'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModuleModal('whatsapp')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    hasWhatsapp
                      ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <Phone className="w-4 h-4 text-emerald-600" />
                    {hasWhatsapp && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                  </div>
                  <span className="text-xs font-bold block leading-tight">
                    {hasWhatsapp ? 'WA Linked' : 'WhatsApp'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 3. Framed Live Website Preview with Tap-Photo, Double-Tap Text & Copy MCP Target */}
        <div
          data-tour="live-canvas"
          className="rounded-2xl overflow-hidden border border-slate-200/90 shadow-md bg-white"
        >
          {/* Mini Browser Address Bar */}
          <div className="h-9 bg-slate-50 border-b border-slate-200 px-2.5 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-white border border-slate-200 text-[10px] font-mono text-slate-600 truncate min-w-0">
              <Lock className="w-3 h-3 text-emerald-600 shrink-0" />
              <span className="truncate">{previewDomainLabel}</span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const next = !pickToCopyMode;
                  setPickToCopyMode(next);
                  if (!next) {
                    clearPickedHighlight();
                    setPickedDomEl(null);
                    setPickedSnapshot(null);
                  } else {
                    setActiveImageTarget(null);
                    setActiveTextTarget(null);
                  }
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all border ${
                  pickToCopyMode
                    ? 'bg-[#0D5771] text-white border-[#0D5771] shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#0D5771]/40'
                }`}
                title="Tap any section, photo, or text to target in AI chat or copy for ChatGPT/Claude"
              >
                <Crosshair className="w-3 h-3" />
                <span>{pickToCopyMode ? 'Picking' : 'Target'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleRefreshSite()}
                disabled={isRefreshing}
                title="Refresh preview with latest changes"
                className="px-2 py-1 rounded-lg bg-[#0D5771]/10 hover:bg-[#0D5771]/18 text-[#0D5771] text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all disabled:opacity-60"
              >
                <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? 'Syncing' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          {/* Multi-Page Switcher Pills when site has sub-pages */}
          {(activeBp.pages || []).length > 0 && (
            <div className="px-2.5 py-1.5 bg-white border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActivePageSlug(null)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                  !activePageSlug ? 'bg-[#0D5771] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                Home
              </button>
              {(activeBp.pages || []).map((pg) => (
                <button
                  key={pg.id || pg.slug}
                  type="button"
                  onClick={() => setActivePageSlug(pg.slug)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                    activePageSlug === pg.slug ? 'bg-[#0D5771] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {pg.navLabel || pg.title}
                </button>
              ))}
            </div>
          )}

          {/* Lightweight Touch Editing Hint Bar */}
          {pickToCopyMode ? (
            <div className="px-3 py-1.5 bg-[#0D5771] text-white flex items-center justify-center gap-2 text-[10px] font-mono font-bold">
              <Crosshair className="w-3 h-3 text-amber-300 shrink-0" />
              <span>Target Mode · Tap any section, photo, or text</span>
            </div>
          ) : (
            <div className="px-3 py-1.5 bg-[#0D5771]/5 border-b border-slate-100 flex items-center justify-center gap-3 text-[10px] font-mono text-[#0D5771]">
              <span className="flex items-center gap-1">
                <ImageIcon className="w-3 h-3 shrink-0" />
                <span>Tap media to swap</span>
              </span>
              <span className="text-slate-300">•</span>
              <span className="flex items-center gap-1">
                <Type className="w-3 h-3 shrink-0" />
                <span>Double-tap text to edit</span>
              </span>
            </div>
          )}

          {/* Interactive Live Rendered Site (shows signature StudioLoader while hydrating user DB data) */}
          {isHydratingSite || !blueprint ? (
            <StudioLoader
              title="Initializing Cuzmify Studio"
              subtitle="Syncing photos, services & design tokens…"
              className="min-h-[420px]"
            />
          ) : (
            <>
              <style>{`
                .cz-mobile-editable-preview {
                  position: relative;
                  transform: translateZ(0);
                  contain: layout paint;
                  touch-action: pan-y;
                  overflow-x: hidden;
                  overflow-y: hidden;
                  max-width: 100%;
                  -webkit-user-select: none;
                  user-select: none;
                  -webkit-touch-callout: none;
                }
                .cz-mobile-editable-preview [data-cuzmify-template] {
                  position: relative;
                  transform: translateZ(0);
                  overflow: hidden;
                }
                .cz-mobile-editable-preview * {
                  touch-action: manipulation;
                }
                .cz-mobile-editable-preview form input,
                .cz-mobile-editable-preview form select,
                .cz-mobile-editable-preview form textarea {
                  pointer-events: none;
                }
                .cz-mobile-editable-preview img,
                .cz-mobile-editable-preview video {
                  cursor: pointer;
                }
                .cz-mobile-editable-preview [data-cuzmify-field],
                .cz-mobile-editable-preview [data-cuzmify-slot],
                .cz-mobile-editable-preview [data-cuzmify-type="custom-section"],
                .cz-mobile-editable-preview [data-cuzmify-type="faq"],
                .cz-mobile-editable-preview [data-cuzmify-type="testimonials"] {
                  cursor: text;
                }
                .cz-mobile-editable-preview [data-cz-mobile-picked="true"] {
                  outline: 2px solid #0D5771 !important;
                  outline-offset: 2px !important;
                  box-shadow: 0 0 0 4px rgba(13, 87, 113, 0.2) !important;
                }
              `}</style>
              <MemoizedMobileSiteRenderer
                rootRef={previewRootRef}
                blueprint={renderSnapshot.bp}
                templateId={renderSnapshot.tplId}
                siteId={projectId}
                activePageSlug={activePageSlug}
                className="cz-mobile-editable-preview"
                onClick={handlePreviewClick}
                onDoubleClick={handlePreviewDoubleClick}
                onTouchStart={handlePreviewTouchStart}
                onTouchEnd={handlePreviewTouchEnd}
              />
            </>
          )}
        </div>
      </div>

      {/* ── DIRECT MOBILE TAP-TO-SELECT SECTION ACTION BAR (matches Desktop Studio) ── */}
      {!pickToCopyMode && !activeImageTarget && !activeTextTarget && !mobileAiOpen && selectedMobileSection && (() => {
        const canonicalFlow = buildCanonicalPageSections(activeBp);
        const reorderable = canonicalFlow.filter((s) => s.reorderable);
        const rIdx = selectedMobileSection.reorderable
          ? reorderable.findIndex((s) => s.key === selectedMobileSection.key)
          : -1;
        const canUp = selectedMobileSection.reorderable && rIdx > 0;
        const canDown = selectedMobileSection.reorderable && rIdx >= 0 && rIdx < reorderable.length - 1;

        const moveMobileSection = (dir: -1 | 1) => {
          if (!service || !selectedMobileSection.reorderable) return;
          const target = reorderable[rIdx + dir];
          if (!target) return;
          service.moveCanonicalSection(selectedMobileSection.key, target.key);
          setSaveToast(`✓ Moved ${selectedMobileSection.label} ${dir < 0 ? 'up' : 'down'}`);
          setTimeout(() => setSaveToast(null), 1800);
        };

        const removeMobileSection = () => {
          if (!service || selectedMobileSection.sectionKey === 'subpage-hero') return;
          const label = selectedMobileSection.label;
          service.removeSectionByDescriptor({
            sectionKey: selectedMobileSection.sectionKey,
            customSectionId: selectedMobileSection.customSectionId,
            slotId: selectedMobileSection.slotId,
          });
          clearSelectedMobileSection();
          setSaveToast(`Removed ${label}`);
          setTimeout(() => setSaveToast(null), 2000);
        };

        return (
          <div className="fixed inset-x-3 bottom-[74px] z-[68] flex justify-center pointer-events-none animate-in slide-in-from-bottom-2 duration-150">
            <div className="w-full max-w-md pointer-events-auto rounded-2xl bg-[#071A24]/95 text-white border border-white/15 shadow-[0_14px_38px_rgba(7,26,36,0.42)] backdrop-blur-md px-3 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                  <p className="text-xs font-bold truncate">{selectedMobileSection.label}</p>
                  <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/10 text-sky-200 shrink-0">
                    {selectedMobileSection.badge}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={clearSelectedMobileSection}
                  aria-label="Dismiss section bar"
                  className="w-6 h-6 rounded-lg hover:bg-white/10 flex items-center justify-center text-white/70 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const key = selectedMobileSection.key;
                    clearSelectedMobileSection();
                    window.dispatchEvent(
                      new CustomEvent('cuzmify:mobile-open-section-settings', {
                        detail: { sectionKey: key, activePageSlug },
                      })
                    );
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#0D5771] hover:bg-[#116988] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Settings</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const el = selectedMobileSectionElRef.current;
                    clearSelectedMobileSection();
                    targetDomElementInAiChat(el);
                  }}
                  className="py-2 px-3 rounded-xl bg-white/12 hover:bg-white/20 text-amber-300 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <CuzmifyAiIcon className="w-3.5 h-3.5" />
                  <span>AI</span>
                </button>

                {selectedMobileSection.reorderable && (
                  <>
                    <button
                      type="button"
                      disabled={!canUp}
                      onClick={() => moveMobileSection(-1)}
                      aria-label="Move section up"
                      className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer shrink-0"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!canDown}
                      onClick={() => moveMobileSection(1)}
                      aria-label="Move section down"
                      className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer shrink-0"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </>
                )}

                {selectedMobileSection.sectionKey !== 'subpage-hero' && (
                  <button
                    type="button"
                    onClick={removeMobileSection}
                    aria-label={`Remove ${selectedMobileSection.label}`}
                    className="w-9 h-9 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── SLICK MOBILE TRAY: PICKED ELEMENT COPY FOR EXTERNAL MCP ── */}
      {pickToCopyMode && pickedSnapshot && (
        <div className="fixed inset-x-0 bottom-16 z-[100000] p-3 pointer-events-none flex justify-center">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-3.5 space-y-2.5 pointer-events-auto animate-in slide-in-from-bottom duration-150">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-md bg-[#0D5771]/10 text-[#0D5771] text-[11px] font-mono font-bold shrink-0">
                  &lt;{pickedSnapshot.tagName}{pickedSnapshot.id ? `#${pickedSnapshot.id}` : ''}&gt;
                </span>
                <span className="text-[11px] font-mono text-slate-500 truncate">
                  {pickedSnapshot.selector}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearPickedHighlight();
                  setPickedDomEl(null);
                  setPickedSnapshot(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pickedSnapshot.text && (
              <p className="text-[11px] text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-100 line-clamp-2">
                &ldquo;{pickedSnapshot.text}&rdquo;
              </p>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleStepToParent}
                className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                title="Select parent wrapper div or section"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Parent</span>
              </button>

              {pickedImgChild && (
                <button
                  type="button"
                  onClick={() => {
                    clearPickedHighlight();
                    setPickToCopyMode(false);
                    setActiveImageEl(pickedImgChild);
                    setActiveImageTarget(resolveMobileImageTarget(pickedImgChild, activeBp));
                    setPickedDomEl(null);
                    setPickedSnapshot(null);
                  }}
                  className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                >
                  {pickedImgChild.tagName === 'VIDEO' ? 'Swap Video' : 'Swap Media'}
                </button>
              )}

              {pickedEditableField && (
                <button
                  type="button"
                  onClick={() => {
                    clearPickedHighlight();
                    setPickToCopyMode(false);
                    if (pickedDomEl) openTextEditorForElement(pickedDomEl);
                    setPickedDomEl(null);
                    setPickedSnapshot(null);
                  }}
                  className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                >
                  Edit Text
                </button>
              )}

              {pickedDomEl && (() => {
                const secAncestor = pickedDomEl.closest<HTMLElement>(
                  'section[data-cuzmify-type], nav[data-cuzmify-type], footer[data-cuzmify-type], [data-cuzmify-slot]'
                );
                if (!secAncestor) return null;
                const rawType = secAncestor.getAttribute('data-cuzmify-type') || '';
                const rawSlot = secAncestor.getAttribute('data-cuzmify-slot') || '';
                const secId = secAncestor.getAttribute('id') || '';
                const resolvedKey =
                  rawType === 'custom-section' && secId
                    ? `custom:${secId}`
                    : rawType === 'gallery'
                      ? 'portfolio'
                      : rawType
                        ? rawType
                        : rawSlot
                          ? `slot:${rawSlot}`
                          : null;
                if (!resolvedKey) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      clearPickedHighlight();
                      setPickToCopyMode(false);
                      setPickedDomEl(null);
                      setPickedSnapshot(null);
                      window.dispatchEvent(
                        new CustomEvent('cuzmify:mobile-open-section-settings', {
                          detail: { sectionKey: resolvedKey, activePageSlug },
                        })
                      );
                    }}
                    className="px-2.5 py-2 rounded-xl bg-[#0D5771]/10 hover:bg-[#0D5771]/15 text-[#0D5771] border border-[#0D5771]/25 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Settings</span>
                  </button>
                );
              })()}

              <button
                type="button"
                onClick={() => targetDomElementInAiChat(pickedDomEl)}
                className="flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer bg-[#0D5771] hover:bg-[#083D50] text-white shadow-sm"
                title="Open Cuzmify AI chat focused on this element"
              >
                <CuzmifyAiIcon className="w-4 h-4 text-sky-300" />
                <span>Target in AI</span>
              </button>

              <button
                type="button"
                onClick={() => copyDomElementToClipboard(pickedDomEl)}
                className={`py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border ${
                  copiedBanner
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white hover:bg-slate-50 text-[#0D5771] border-[#0D5771]/30'
                }`}
                title="Copy element details to paste into ChatGPT or Claude"
              >
                {copiedBanner ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedBanner ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SLICK MOBILE BOTTOM SHEET 1: VAULT IMAGE PICKER ── */}
      {activeImageTarget && (
        <div
          className="fixed inset-0 z-[100001] bg-slate-950/60 backdrop-blur-[2px] flex items-end justify-center animate-in fade-in duration-150"
          onClick={() => {
            setActiveImageTarget(null);
            setActiveImageEl(null);
          }}
        >
          <div
            className="w-full max-w-lg bg-white rounded-t-3xl border-t border-slate-200 shadow-2xl p-4 pb-6 space-y-4 animate-in slide-in-from-bottom duration-200 max-h-[82vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Pill & Header */}
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto shrink-0" />
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl overflow-hidden border border-slate-200 bg-slate-900 shrink-0">
                  {activeImageTarget.currentSrc &&
                    (activeImageTarget.mediaKind === 'video' || isVideoMediaUrl(activeImageTarget.currentSrc) ? (
                      <video
                        src={activeImageTarget.currentSrc}
                        muted
                        loop
                        autoPlay
                        playsInline
                        controls
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={activeImageTarget.currentSrc}
                        alt={activeImageTarget.label}
                        className="w-full h-full object-cover"
                      />
                    ))}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#0D5771] font-bold">
                    {activeImageTarget.mediaKind === 'video' ? 'Replace Video' : 'Replace Photo'}
                  </p>
                  <h3 className="text-sm font-bold text-slate-900 truncate">{activeImageTarget.label}</h3>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {(() => {
                  const key =
                    activeImageTarget.role === 'gallery'
                      ? 'portfolio'
                      : activeImageTarget.role === 'hero'
                        ? 'hero'
                        : activeImageTarget.role === 'service'
                          ? 'services'
                          : activeImageTarget.role === 'product'
                            ? 'products'
                            : activeImageTarget.role === 'subpage_hero'
                              ? 'subpage-hero'
                              : activeImageTarget.customSectionId
                                ? `custom:${activeImageTarget.customSectionId}`
                                : null;
                  if (!key) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        const slug = activeImageTarget.pageSlug || activePageSlug;
                        setActiveImageTarget(null);
                        setActiveImageEl(null);
                        window.dispatchEvent(
                          new CustomEvent('cuzmify:mobile-open-section-settings', {
                            detail: { sectionKey: key, activePageSlug: slug },
                          })
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      title="Open section settings"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#0D5771]" />
                      <span>Settings</span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  onClick={() => targetDomElementInAiChat(activeImageEl)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#0D5771]/10 hover:bg-[#0D5771]/18 text-[#0D5771] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  title="Send this item to Cuzmify AI chat"
                >
                  <CuzmifyAiIcon className="w-3.5 h-3.5" />
                  <span>Target</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyDomElementToClipboard(activeImageEl)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  title="Copy element details to paste into ChatGPT or Claude"
                >
                  <Copy className="w-3.5 h-3.5 text-[#0D5771]" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveImageTarget(null);
                    setActiveImageEl(null);
                  }}
                  className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Quick Before / After Side Switcher */}
            {(activeImageTarget.role === 'before_after_before' ||
              activeImageTarget.role === 'before_after_after') &&
              activeImageTarget.customSectionId && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 border border-slate-200 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const nextTarget = resolveBeforeAfterImageTarget(
                        activeBp,
                        activeImageTarget.customSectionId!,
                        'before'
                      );
                      if (nextTarget) setActiveImageTarget(nextTarget);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                      activeImageTarget.role === 'before_after_before'
                        ? 'bg-white text-[#0D5771] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Before Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextTarget = resolveBeforeAfterImageTarget(
                        activeBp,
                        activeImageTarget.customSectionId!,
                        'after'
                      );
                      if (nextTarget) setActiveImageTarget(nextTarget);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                      activeImageTarget.role === 'before_after_after'
                        ? 'bg-white text-[#0D5771] shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    After Photo
                  </button>
                </div>
              )}

            {/* Quick Phone Upload CTA */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              onChange={handleUploadNewPhoto}
              className="hidden"
            />
            <button
              type="button"
              disabled={isUploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2.5 px-4 rounded-2xl bg-[#0D5771] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#083D50] transition-all cursor-pointer shrink-0 disabled:opacity-60"
            >
              {isUploadingPhoto ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UploadCloud className="w-4 h-4" />
              )}
              <span>{isUploadingPhoto ? 'Uploading…' : 'Upload Photo or Video from Phone'}</span>
            </button>

            {/* Media Vault Grid */}
            <div className="flex-1 overflow-y-auto min-h-0 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                  Media Vault ({vaultAssets.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveImageTarget(null);
                    setActiveImageEl(null);
                    setActiveModuleModal('media');
                  }}
                  className="text-[11px] font-bold text-[#0D5771] cursor-pointer"
                >
                  Open Full Vault →
                </button>
              </div>

              {vaultAssets.length === 0 ? (
                <div className="py-8 text-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                  No photos or videos in your Media Vault yet. Upload one above!
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 pb-1">
                  {vaultAssets.map((asset) => {
                    const mediaSrc = getAssetRenderSource(asset);
                    const poster = getAssetPosterUrl(asset);
                    const kind = resolveAssetMediaKind(asset);
                    const isCurrent =
                      activeImageTarget.currentSrc === mediaSrc ||
                      activeImageTarget.currentSrc === asset.url ||
                      (Boolean(poster) && activeImageTarget.currentSrc === poster) ||
                      (activeImageTarget.assetId && activeImageTarget.assetId === asset.id);
                    return (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => handlePickVaultAsset(asset)}
                        className={`relative aspect-square rounded-2xl overflow-hidden border-2 transition-all cursor-pointer bg-slate-900 ${
                          isCurrent
                            ? 'border-[#0D5771] ring-2 ring-[#0D5771]/25'
                            : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        {kind === 'video' ? (
                          poster ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={poster} alt={asset.name} className="w-full h-full object-cover opacity-85" />
                          ) : (
                            <video src={mediaSrc} muted playsInline preload="metadata" className="w-full h-full object-cover opacity-85" />
                          )
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={mediaSrc} alt={asset.name} className="w-full h-full object-cover" />
                        )}
                        {kind === 'video' && (
                          <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-black/75 text-white text-[9px] font-mono font-bold inline-flex items-center gap-0.5">
                            <Play className="w-2.5 h-2.5 fill-white" />
                            <span>VID</span>
                          </span>
                        )}
                        {isCurrent && (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#0D5771] text-white flex items-center justify-center shadow-sm">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── SLICK MOBILE BOTTOM SHEET 2: DOUBLE-TAP TEXT EDITOR ── */}
      {activeTextTarget && (
        <div
          className="fixed inset-0 z-[100001] bg-slate-950/60 backdrop-blur-[2px] flex items-end justify-center animate-in fade-in duration-150"
          onClick={() => {
            if (Date.now() - lastTouchEditOpenedAtRef.current < 400) return;
            setActiveTextTarget(null);
            setActiveTextEl(null);
          }}
        >
          <form
            onSubmit={handleSaveTextEdit}
            className="w-full max-w-lg bg-white rounded-t-3xl border-t border-slate-200 shadow-2xl p-4 pb-6 space-y-3 animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto" />
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#0D5771] font-bold">
                  Inline Edit
                </p>
                <h3 className="text-sm font-bold text-slate-900 truncate">{activeTextTarget.label}</h3>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => targetDomElementInAiChat(activeTextEl)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#0D5771]/10 hover:bg-[#0D5771]/18 text-[#0D5771] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  title="Send this item to Cuzmify AI chat"
                >
                  <CuzmifyAiIcon className="w-3.5 h-3.5" />
                  <span>Target</span>
                </button>
                <button
                  type="button"
                  onClick={() => copyDomElementToClipboard(activeTextEl)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  title="Copy element details to paste into ChatGPT or Claude"
                >
                  <Copy className="w-3.5 h-3.5 text-[#0D5771]" />
                  <span>Copy</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTextTarget(null);
                    setActiveTextEl(null);
                  }}
                  className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {activeTextTarget.multiline ? (
              <textarea
                autoFocus
                rows={3}
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-2xl focus:outline-none focus:border-[#0D5771] text-slate-900"
              />
            ) : (
              <input
                autoFocus
                type={activeTextTarget.kind === 'service_price' ? 'number' : 'text'}
                value={textDraft}
                onChange={(e) => setTextDraft(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-2xl focus:outline-none focus:border-[#0D5771] text-slate-900"
              />
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTextTarget(null);
                  setActiveTextEl(null);
                }}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-2xl bg-[#0D5771] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-[#083D50] transition-all cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Apply &amp; Save</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
