import type { Editor } from 'grapesjs';
import { GrapesAdapter } from './GrapesAdapter';
import { HeadlessBlueprintAdapter } from './HeadlessBlueprintAdapter';
import { ThemeEngine } from '../theme/ThemeEngine';
import { ComponentRegistry } from './ComponentRegistry';
import { BlockRegistry } from './BlockRegistry';
import { HistoryManager, type HistorySnapshot } from './HistoryManager';
import { BlueprintManager } from './BlueprintManager';
import { SUPPORTED_CURRENCIES, type BusinessBlueprint, type BlueprintCustomSection, type BlueprintPage, type ServiceItem, type ProductItem, type BusinessProfile, type WhatsAppModuleConfig, type ActionBinding, type MediaVaultAsset } from '@/core/blueprint-schema';
import { renderTemplateEngine, resolveTemplateEngineId, TEMPLATE_ENGINES, type TemplateEngineId } from '@/core/template-engines';
import { resolveTemplatePreset, type TemplatePreset } from '@/core/template-presets';
import { resolveNicheBlueprint } from '@/core/niche-blueprints';
import type { ThemeName } from '@/core/project-schema';
import type { CuzmifyComponentTraits } from '@/core/types';
import {
  buildSlimSaveSitePayload,
  readStudioLocalSnapshot,
  writeStudioLocalSnapshot,
  type StudioLocalSnapshot,
} from './blueprint-persistence';
import { mergeInstagramMediaIntoVault } from '@/lib/media-vault-merge';
import {
  getAssetPosterUrl,
  getAssetRenderSource,
  isVideoMediaUrl,
  renderSmartMediaHtml,
  resolveAssetMediaKind,
} from '@/core/media-utils';
import { buildCanonicalPageSections, CANONICAL_BODY_ORDER } from '../sections-catalog';
import { fetchStudioSitePayload } from './studio-site-cache';

export class EditorService {
  private adapter: GrapesAdapter | HeadlessBlueprintAdapter;
  private themeEngine: ThemeEngine;
  private historyManager: HistoryManager;
  private blueprintManager: BlueprintManager;
  private changeListeners: Array<() => void> = [];
  private selectionListeners: Array<(type: string | null) => void> = [];
  private historyListeners: Array<(state: { canUndo: boolean; canRedo: boolean; description?: string }) => void> = [];
  private blueprintListeners: Array<(blueprint: BusinessBlueprint) => void> = [];
  private isMoving = false;
  private snapshotDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private currentTheme: ThemeName = 'bram-light';
  private activeSiteId: string | null = null;
  private hasCustomCanvasBlocks = false;
  private lastSyncedCanvasKey = '';

  constructor(grapesEditor: Editor | null, initialBusinessName?: string) {
    this.blueprintManager = new BlueprintManager(initialBusinessName);
    this.adapter = grapesEditor
      ? new GrapesAdapter(grapesEditor)
      : new HeadlessBlueprintAdapter(() => this.blueprintManager.getBlueprint());
    this.themeEngine = new ThemeEngine(this.adapter);
    this.historyManager = new HistoryManager(50);

    if (grapesEditor) {
      ComponentRegistry.register(grapesEditor);
      BlockRegistry.register(grapesEditor);
    }

    // Forward blueprint updates & dynamically synchronize canvas DOM
    this.blueprintManager.onChange((bp) => {
      if (!this.isRestoringState) {
        this.syncCanvasWithBlueprint(bp);
      }
      this.blueprintListeners.forEach((fn) => fn(bp));
      if (!this.isRestoringState) {
        this.notifyChange();
      }
    });

    // Forward history changes to reactive subscribers
    this.historyManager.onChange((state) => {
      this.historyListeners.forEach((fn) => fn(state));
    });

    // Listen to canvas mutations and record debounced snapshot
    this.adapter.on('change:changesCount', () => {
      this.handleDebouncedChange('Canvas edit', 'manual_edit');
    });

    this.adapter.on('cuzmify:change', () => {
      this.handleDebouncedChange('Canvas content update', 'manual_edit');
    });

    this.adapter.on('component:add', () => {
      this.handleDebouncedChange('Added component', 'block_insert');
    });

    this.adapter.on('component:remove', (comp: unknown) => {
      if (this.isRestoringState || this.isSyncingFromCanvas || this.isRemovingSection) return;
      const model = comp as any;
      const attrs = (model?.getAttributes?.() || model?.get?.('attributes') || {}) as Record<string, string>;
      const tagName = String(model?.get?.('tagName') || model?.attributes?.tagName || '').toLowerCase();
      const domId = attrs.id || undefined;
      const cuzmifyType = attrs['data-cuzmify-type'] || undefined;
      const sectionId = attrs['data-cuzmify-section-id'] || undefined;
      const slotId = attrs['data-cuzmify-slot'] || undefined;

      const isSectionLevelNode =
        tagName === 'section' ||
        tagName === 'nav' ||
        tagName === 'footer' ||
        Boolean(cuzmifyType) ||
        Boolean(sectionId) ||
        Boolean(slotId);

      if (isSectionLevelNode) {
        const persisted = this.applySectionRemovalToBlueprint(
          { domId, cuzmifyType, slotId, tagName, sectionId },
          true
        );
        if (persisted) return;
      }
      this.handleDebouncedChange('Removed component', 'manual_edit');
    });

    this.adapter.on('component:selected', (comp: unknown) => {
      const model = comp as any;
      if (!model) {
        this.selectionListeners.forEach((fn) => fn(null));
        return;
      }
      const rawType = model.get?.('type');
      const tagName = (model.get?.('tagName') || model.attributes?.tagName || 'div').toLowerCase();
      // Ensure custom cuzmify blocks preserve their block name, else resolve to tagName (div, section, a, p, button, img)
      const resolvedType = rawType && rawType !== 'default' && rawType !== 'wrapper' ? rawType : tagName;
      this.selectionListeners.forEach((fn) => fn(resolvedType));
    });

    this.adapter.on('component:deselected', () => {
      this.selectionListeners.forEach((fn) => fn(null));
      this.syncBlueprintFromCanvas();
    });

    this.adapter.on('rte:enable', () => {
      this.isRteActive = true;
    });

    this.adapter.on('rte:disable', () => {
      this.isRteActive = false;
      this.syncBlueprintFromCanvas();
      this.notifyChange();
      this.recordSnapshot('Inline text edit', 'manual_edit');
    });
  }

  private isRestoringState = false;
  private isSyncingFromCanvas = false;
  private isRemovingSection = false;
  private isRteActive = false;
  private reactSelectedEl: HTMLElement | null = null;

  public isHeadlessMode(): boolean {
    return Boolean(this.adapter.isHeadless);
  }

  public setReactSelectedElement(el: HTMLElement | null): void {
    this.reactSelectedEl = el;
  }

  // ── Canvas ➔ Blueprint Upstream Sync (Bidirectional Engine) ───────────────
  public syncBlueprintFromCanvas(): void {
    if (this.isRestoringState || this.isSyncingFromCanvas || this.isRteActive) return;

    try {
      const doc = this.adapter.getDoc();
      if (!doc) return;

      const bp = this.blueprintManager.getBlueprint();
      let profileUpdated = false;
      const profileUpdates: Partial<BusinessProfile> = {};

      // 1. Check Primary Brand Name Anchor
      const isModernTemplate = Boolean(doc.querySelector('[data-cuzmify-template]'));
      const brandEl = doc.querySelector(
        '[data-cuzmify-field="business-name"], .brand-name, .cuzmify-brand-name, nav[data-cuzmify-type="navbar"] span:first-of-type, nav[data-brand] span:first-of-type'
      );
      if (brandEl) {
        const rawBrand = (brandEl.textContent || '').trim();
        if (rawBrand && rawBrand !== bp.profile.name) {
          profileUpdates.name = rawBrand;
          profileUpdated = true;

          // Keep legacy announcement bar synced in real-time
          if (!isModernTemplate) {
            const announcementSpans = doc.querySelectorAll('div span');
            announcementSpans.forEach((el) => {
              if (el.textContent && el.textContent.includes('✦') && el.textContent.toLowerCase().includes('luxury artistry')) {
                el.textContent = `✦ ${rawBrand} Luxury Artistry`;
              }
            });
          }
        }
      }

      // 1b. Harvest inline Headline & Subheadline edits into customCopy so template switching is 100% lossless
      let copyUpdated = false;
      const copyUpdates: Record<string, string> = {};
      const headlineEl = doc.querySelector('[data-cuzmify-field="headline"]');
      if (headlineEl) {
        const rawH = (headlineEl.textContent || '').trim();
        if (rawH && rawH !== (bp.customCopy?.headline || bp.profile.tagline)) {
          copyUpdates.headline = rawH;
          copyUpdated = true;
        }
      }
      const subEl = doc.querySelector('[data-cuzmify-field="subheadline"]');
      if (subEl) {
        const rawSub = (subEl.textContent || '').trim();
        if (rawSub && rawSub !== (bp.customCopy?.subheadline || bp.profile.bio)) {
          copyUpdates.subheadline = rawSub;
          copyUpdated = true;
        }
      }

      // 2. Check Service Prices edited directly on canvas cards
      const services = [...bp.modules.services.items];
      const currency = bp.profile.currency || 'USD';
      const currencySymbol = SUPPORTED_CURRENCIES[currency]?.symbol || '$';
      const currencyRegex = /^(\$|€|£|₦|CA\$|A\$|AED|KSh|R)\s*(\d+(?:,\d+)?(?:\.\d+)?)/i;

      const serviceCards = doc.querySelectorAll('[data-cuzmify-target-id^="srv-"], .services-grid > div, [data-cuzmify-type="services"] div[style*="border-radius"]');
      let serviceUpdated = false;

      serviceCards.forEach((card) => {
        const targetId = card.getAttribute('data-cuzmify-target-id');
        const priceEl = card.querySelector('[data-cuzmify-field="service-price"], .service-price, span[style*="font-weight:900"]');
        const titleEl = card.querySelector('[data-cuzmify-field="service-name"], .service-title, h3');

        if (priceEl && targetId) {
          const match = (priceEl.textContent || '').trim().match(currencyRegex);
          if (match) {
            const newPrice = parseFloat(match[2].replace(/,/g, ''));
            const srv = services.find((s) => s.id === targetId);
            if (srv && !isNaN(newPrice) && srv.price !== newPrice) {
              srv.price = newPrice;
              serviceUpdated = true;
            }
          }
        }

        if (titleEl && targetId) {
          const newTitle = (titleEl.textContent || '').trim();
          const srv = services.find((s) => s.id === targetId);
          if (srv && newTitle && srv.name !== newTitle) {
            srv.name = newTitle;
            serviceUpdated = true;
          }
        }
      });

      if (profileUpdated || serviceUpdated || copyUpdated) {
        this.isSyncingFromCanvas = true;
        if (profileUpdated) {
          this.blueprintManager.updateProfile(profileUpdates);
        }
        if (copyUpdated) {
          this.blueprintManager.updateCustomCopy(copyUpdates);
        }
        if (serviceUpdated) {
          this.blueprintManager.setServices(services);
        }

        // Update booking select dropdowns to reflect new service prices/name
        const selects = doc.querySelectorAll('select');
        selects.forEach((sel) => {
          const optionsList = Array.from(sel.options);
          const isServiceSelect =
            sel.getAttribute('data-cuzmify-type') === 'service-select' ||
            optionsList.some(
              (opt) =>
                opt.text.includes('(') ||
                opt.text.includes('$') ||
                opt.text.includes('₦') ||
                opt.text.includes('€') ||
                opt.text.includes('£') ||
                opt.text.toLowerCase().includes('glam') ||
                opt.text.toLowerCase().includes('bridal')
            );
          if (isServiceSelect && services.length > 0) {
            sel.innerHTML = services
              .map((srv) => `<option value="${srv.id}">${srv.name} (${currencySymbol}${srv.price})</option>`)
              .join('');
          }
        });

        // Update WhatsApp action links with new brand name and prices
        const waLinks = doc.querySelectorAll('a');
        waLinks.forEach((a) => {
          const action = a.getAttribute('data-cuzmify-action');
          const targetId = a.getAttribute('data-cuzmify-target-id');
          const href = a.getAttribute('href') || '';
          if (action === 'whatsapp:booking' || (!action && href.includes('wa.me'))) {
            const newUrl = this.blueprintManager.generateWhatsAppLink({ type: 'booking', targetId: targetId || undefined });
            a.setAttribute('href', newUrl);
          }
        });

        this.isSyncingFromCanvas = false;
      }
    } catch (err) {
      this.isSyncingFromCanvas = false;
      console.warn('[EditorService] Error in syncBlueprintFromCanvas:', err);
    }
  }

  // ── Instagram Media Ingestion Auto-Injector ────────────────────────────────
  public injectInstagramMediaToCanvas(mediaVault?: MediaVaultAsset[]): void {
    const existingVault = this.blueprintManager.getMediaVault();
    const assets =
      mediaVault && mediaVault.length > 0
        ? mediaVault.some((m) => m.source === 'instagram') && existingVault.some((m) => m.source !== 'instagram' && m.source !== 'template')
          ? mergeInstagramMediaIntoVault(existingVault, mediaVault, 30)
          : mediaVault
        : existingVault;
    // Filter to valid assets with image URLs or video poster thumbnails
    const validMedia = assets.filter((m) => Boolean(m.thumbnailUrl || m.url));

    if (validMedia.length === 0) return;

    try {
      const heroAsset = validMedia[0];
      const aboutAsset = validMedia[1] || heroAsset;
      const galleryPool = validMedia.length > 2 ? validMedia.slice(2) : validMedia;

      const applyAssetToComponent = (comp: any, asset: MediaVaultAsset, role?: 'hero' | 'gallery') => {
        if (!comp || !asset) return;
        const kind = resolveAssetMediaKind(asset);
        const renderSrc = getAssetRenderSource(asset);
        const poster = getAssetPosterUrl(asset);
        const compTag = (comp.get?.('tagName') || '').toLowerCase();
        if (kind === 'video' && compTag !== 'video' && typeof comp.replaceWith === 'function') {
          const attrs = (comp.getAttributes?.() || {}) as Record<string, string>;
          comp.replaceWith(
            renderSmartMediaHtml({
              mediaKind: 'video',
              src: renderSrc,
              poster,
              alt: asset.name,
              style: attrs.style || 'width:100%;height:100%;object-fit:cover;display:block;',
              className: attrs.class,
              role: (attrs['data-cuzmify-img-role'] as 'hero' | 'service' | 'gallery' | undefined) || role,
              assetId: asset.id,
            })
          );
          return;
        }
        const safeFallback = kind === 'video' ? poster || renderSrc : renderSrc;
        comp.addAttributes?.({
          src: safeFallback,
          ...(asset.name ? { alt: asset.name } : {}),
          'data-cuzmify-asset-id': asset.id,
          'data-cuzmify-media-kind': kind,
        });
      };

      // 1. Update GrapesJS Component Tree (critical for editor.getHtml() and live site serialization)
      const editor = (this.adapter as any).editor;
      const wrapper = editor?.getWrapper?.();
      if (wrapper) {
        // Hero
        const heroComps = wrapper.find('section#hero img, section#hero video, [data-cuzmify-type="hero"] img, [data-cuzmify-type="hero"] video, header img');
        if (heroComps.length > 0 && heroAsset) {
          applyAssetToComponent(heroComps[0], heroAsset, 'hero');
        }

        // About
        const aboutComps = wrapper.find('section#about img, section#about video, [data-cuzmify-type="about"] img, [data-cuzmify-type="about"] video');
        if (aboutComps.length > 0 && aboutAsset) {
          applyAssetToComponent(aboutComps[0], aboutAsset, 'gallery');
        }

        // Gallery Grid - replace all items with available pool
        const galleryComps = wrapper.find('section#portfolio img, section#portfolio video, [data-cuzmify-type="gallery"] img, [data-cuzmify-type="gallery"] video, .gallery-grid img, .gallery-grid video');
        if (galleryComps.length > 0) {
          galleryComps.forEach((comp: any, idx: number) => {
            const item = galleryPool[idx % galleryPool.length];
            if (item && getAssetRenderSource(item)) {
              applyAssetToComponent(comp, item, 'gallery');
            }
          });
        }
      }

      // 2. Mutate active iframe DOM directly for instant visual feedback
      const doc = this.adapter.getDoc();
      if (doc) {
        const heroImgs = doc.querySelectorAll('section#hero img, [data-cuzmify-type="hero"] img, header img');
        if (heroImgs.length > 0 && heroAsset) {
          const u = heroAsset.thumbnailUrl || heroAsset.url;
          (heroImgs[0] as HTMLImageElement).src = u;
          if (heroAsset.name) (heroImgs[0] as HTMLImageElement).alt = heroAsset.name;
        }

        const aboutImgs = doc.querySelectorAll('section#about img, [data-cuzmify-type="about"] img');
        if (aboutImgs.length > 0 && aboutAsset) {
          const u = aboutAsset.thumbnailUrl || aboutAsset.url;
          (aboutImgs[0] as HTMLImageElement).src = u;
        }

        const galleryImgs = doc.querySelectorAll('section#portfolio img, [data-cuzmify-type="gallery"] img, .gallery-grid img');
        if (galleryImgs.length > 0) {
          galleryImgs.forEach((img, idx) => {
            const item = galleryPool[idx % galleryPool.length];
            const u = item?.thumbnailUrl || item?.url;
            if (u) {
              (img as HTMLImageElement).src = u;
              if (item.name) (img as HTMLImageElement).alt = item.name;
            }
          });
        }
      }

      // Update blueprint's media vault ONLY if caller passed new assets that differ from stored vault
      if (mediaVault && mediaVault.length > 0) {
        const prevIds = existingVault.map((m) => m.id).join(',');
        const nextIds = assets.map((m) => m.id).join(',');
        if (prevIds !== nextIds) {
          this.blueprintManager.setMediaVault(assets);
          this.notifyChange();
        }
      }
    } catch (err) {
      console.warn('[EditorService] Error in injectInstagramMediaToCanvas:', err);
    }
  }

  // ── Snapshot Capture Engine ───────────────────────────────────────────────
  public recordSnapshot(description: string, source: HistorySnapshot['source'], themeOverride?: ThemeName): void {
    if (this.isRestoringState || this.historyManager.isPerformingRestore) return;

    try {
      const theme = themeOverride || this.currentTheme;
      // Fast lossless path: avoid expensive GrapesJS getHtml/getCss/getProjectData DOM serialization
      // on mobile headless mode or standard blueprint edits.
      if (this.adapter.isHeadless || !this.hasCustomCanvasBlocks) {
        const bp = this.blueprintManager.getBlueprint();
        this.historyManager.push({
          id: `snap-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          timestamp: Date.now(),
          description,
          source,
          html: '',
          css: '',
          theme,
          blueprintJson: this.historyManager.serializeBlueprint(bp),
        });
        return;
      }

      const html = this.adapter.getHtml();
      const css = this.adapter.getCss();
      const grapesData = this.adapter.getProjectData();

      this.historyManager.push({
        id: `snap-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        timestamp: Date.now(),
        description,
        source,
        html,
        css,
        theme,
        grapesData,
      });
    } catch (err) {
      console.warn('[EditorService] Could not capture snapshot:', err);
    }
  }

  private handleDebouncedChange(description: string, source: HistorySnapshot['source']): void {
    if (this.isRestoringState || this.isSyncingFromCanvas || this.historyManager.isPerformingRestore) return;

    // While user is actively typing in RTE, do not trigger DOM modifications or React re-renders mid-stroke
    if (this.isRteActive) {
      if (this.snapshotDebounceTimer) clearTimeout(this.snapshotDebounceTimer);
      this.snapshotDebounceTimer = setTimeout(() => {
        if (!this.isRteActive) {
          this.syncBlueprintFromCanvas();
          this.notifyChange();
          this.recordSnapshot(description, source);
        }
      }, 800);
      return;
    }

    this.notifyChange();
    this.syncBlueprintFromCanvas();

    if (this.snapshotDebounceTimer) clearTimeout(this.snapshotDebounceTimer);
    this.snapshotDebounceTimer = setTimeout(() => {
      if (this.isRestoringState || this.historyManager.isPerformingRestore || this.isRteActive) return;
      this.recordSnapshot(description, source);
    }, 500);
  }

  // ── Universal Undo / Redo ─────────────────────────────────────────────────
  public undo(): boolean {
    if (this.snapshotDebounceTimer) {
      clearTimeout(this.snapshotDebounceTimer);
      this.snapshotDebounceTimer = null;
    }

    this.isRestoringState = true;
    const previous = this.historyManager.undo();
    if (!previous) {
      this.adapter.undo();
      this.notifyChange();
      setTimeout(() => {
        this.isRestoringState = false;
      }, 600);
      return this.historyManager.canUndo();
    }

    try {
      if (previous.blueprintJson) {
        const parsedBp = this.historyManager.deserializeBlueprint(previous.blueprintJson);
        this.blueprintManager.hydrate(parsedBp);
        this.lastSyncedCanvasKey = '';
        if (!this.adapter.isHeadless) {
          this.syncCanvasWithBlueprint(this.blueprintManager.getBlueprint());
          this.adapter.sanitizeCanvas();
        }
        this.blueprintListeners.forEach((fn) => fn(this.blueprintManager.getBlueprint()));
      } else {
        this.adapter.setHtmlContent(previous.html);
        this.adapter.sanitizeCanvas();
      }
      if (previous.theme) {
        this.currentTheme = previous.theme;
        this.themeEngine.applyTheme(previous.theme);
      }
      this.notifyChange();
      return true;
    } catch (err) {
      console.error('[EditorService] Undo restore error:', err);
      return false;
    } finally {
      setTimeout(() => {
        this.isRestoringState = false;
      }, 600);
    }
  }

  public redo(): boolean {
    if (this.snapshotDebounceTimer) {
      clearTimeout(this.snapshotDebounceTimer);
      this.snapshotDebounceTimer = null;
    }

    this.isRestoringState = true;
    const next = this.historyManager.redo();
    if (!next) {
      this.adapter.redo();
      this.notifyChange();
      setTimeout(() => {
        this.isRestoringState = false;
      }, 600);
      return this.historyManager.canRedo();
    }

    try {
      if (next.blueprintJson) {
        const parsedBp = this.historyManager.deserializeBlueprint(next.blueprintJson);
        this.blueprintManager.hydrate(parsedBp);
        this.lastSyncedCanvasKey = '';
        if (!this.adapter.isHeadless) {
          this.syncCanvasWithBlueprint(this.blueprintManager.getBlueprint());
          this.adapter.sanitizeCanvas();
        }
        this.blueprintListeners.forEach((fn) => fn(this.blueprintManager.getBlueprint()));
      } else {
        this.adapter.setHtmlContent(next.html);
        this.adapter.sanitizeCanvas();
      }
      if (next.theme) {
        this.currentTheme = next.theme;
        this.themeEngine.applyTheme(next.theme);
      }
      this.notifyChange();
      return true;
    } catch (err) {
      console.error('[EditorService] Redo restore error:', err);
      return false;
    } finally {
      setTimeout(() => {
        this.isRestoringState = false;
      }, 600);
    }
  }

  public canUndo(): boolean {
    return this.historyManager.canUndo();
  }

  public canRedo(): boolean {
    return this.historyManager.canRedo();
  }

  public onHistoryChange(listener: (state: { canUndo: boolean; canRedo: boolean; description?: string }) => void): () => void {
    this.historyListeners.push(listener);
    listener({ canUndo: this.canUndo(), canRedo: this.canRedo() });
    return () => {
      this.historyListeners = this.historyListeners.filter((l) => l !== listener);
    };
  }

  // ── Blueprint & Lossless Template Engine APIs ─────────────────────────────
  getBlueprint(): BusinessBlueprint {
    return this.blueprintManager.getBlueprint();
  }

  getTemplateId(): TemplateEngineId {
    return resolveTemplateEngineId(this.blueprintManager.getTemplateId());
  }

  getNicheId(): string {
    return this.blueprintManager.getNicheId();
  }

  /**
   * Losslessly switches the site's visual Template Preset or base Engine while preserving
   * 100% of owner content (photos, services, prices, WhatsApp, custom headlines).
   */
  switchTemplate(
    templateOrPresetInput: string,
    siteId?: string,
    options?: { keepBrandColors?: boolean }
  ): TemplatePreset {
    this.syncBlueprintFromCanvas();
    this.isSyncingFromCanvas = true;
    let appliedPreset: TemplatePreset;
    try {
      appliedPreset = this.blueprintManager.applyTemplatePreset(templateOrPresetInput, options);
      if (!this.adapter.isHeadless) {
        const rendered = renderTemplateEngine(
          appliedPreset.baseTemplateId,
          this.blueprintManager.getBlueprint(),
          { siteId }
        );
        this.adapter.setHtmlContent(rendered.fullHtml);
        this.adapter.sanitizeCanvas();
      }
      this.recordSnapshot(`Switched Template: ${appliedPreset.name}`, 'manual_edit');
    } finally {
      this.isSyncingFromCanvas = false;
    }
    this.blueprintListeners.forEach((fn) => fn(this.blueprintManager.getBlueprint()));
    this.notifyChange();
    return appliedPreset;
  }

  /**
   * Switches the business's Service Niche Blueprint without inventing fake services/prices.
   */
  switchNiche(nicheIdOrCategory: string, siteId?: string): void {
    this.syncBlueprintFromCanvas();
    const niche = resolveNicheBlueprint(nicheIdOrCategory);
    this.isSyncingFromCanvas = true;
    try {
      this.blueprintManager.setNicheId(niche.id, niche.label);
      if (!this.adapter.isHeadless) {
        const rendered = renderTemplateEngine(this.getTemplateId(), this.blueprintManager.getBlueprint(), { siteId });
        this.adapter.setHtmlContent(rendered.fullHtml);
        this.adapter.sanitizeCanvas();
      }
      this.recordSnapshot(`Switched Niche: ${niche.label}`, 'manual_edit');
    } finally {
      this.isSyncingFromCanvas = false;
    }
    this.blueprintListeners.forEach((fn) => fn(this.blueprintManager.getBlueprint()));
    this.notifyChange();
  }

  rebuildFromTemplate(siteId?: string): void {
    const rendered = renderTemplateEngine(this.getTemplateId(), this.blueprintManager.getBlueprint(), { siteId });
    this.adapter.setHtmlContent(rendered.fullHtml);
    this.adapter.sanitizeCanvas();
    this.notifyChange();
  }

  getProfile(): BusinessProfile {
    return this.blueprintManager.getProfile();
  }

  getServices(): ServiceItem[] {
    return this.blueprintManager.getServices();
  }

  getProducts(): ProductItem[] {
    return this.blueprintManager.getProducts();
  }

  getWhatsAppConfig(): WhatsAppModuleConfig {
    return this.blueprintManager.getWhatsAppConfig();
  }

  updateProfile(updates: Partial<BusinessProfile>): void {
    this.blueprintManager.updateProfile(updates);
    this.recordSnapshot('Updated Business Profile', 'manual_edit');
  }

  updateWhatsAppConfig(updates: Partial<WhatsAppModuleConfig>): void {
    this.blueprintManager.updateWhatsAppConfig(updates);
    this.recordSnapshot('Updated WhatsApp Engine', 'manual_edit');
  }

  addServiceItem(item: Omit<ServiceItem, 'id'>): ServiceItem {
    const res = this.blueprintManager.addServiceItem(item);
    this.recordSnapshot(`Added Service: ${item.name}`, 'manual_edit');
    return res;
  }

  updateServiceItem(id: string, updates: Partial<ServiceItem>): void {
    this.blueprintManager.updateServiceItem(id, updates);
    this.recordSnapshot('Updated Service Item', 'manual_edit');
  }

  deleteServiceItem(id: string): void {
    this.blueprintManager.deleteServiceItem(id);
    this.recordSnapshot('Deleted Service Item', 'manual_edit');
  }

  addProductItem(item: Omit<ProductItem, 'id'>): ProductItem {
    const res = this.blueprintManager.addProductItem(item);
    this.recordSnapshot(`Added Product: ${item.name}`, 'manual_edit');
    return res;
  }

  updateProductItem(id: string, updates: Partial<ProductItem>): void {
    this.blueprintManager.updateProductItem(id, updates);
    this.recordSnapshot('Updated Product Item', 'manual_edit');
  }

  deleteProductItem(id: string): void {
    this.blueprintManager.deleteProductItem(id);
    this.recordSnapshot('Deleted Product Item', 'manual_edit');
  }

  getMediaVault(): MediaVaultAsset[] {
    return this.blueprintManager.getMediaVault();
  }

  addMediaAsset(asset: Omit<MediaVaultAsset, 'id' | 'addedAt'>): MediaVaultAsset {
    const res = this.blueprintManager.addMediaAsset(asset);
    this.recordSnapshot(`Added Media Asset: ${asset.name}`, 'manual_edit');
    return res;
  }

  setMediaVault(assets: MediaVaultAsset[]): void {
    this.blueprintManager.setMediaVault(assets);
    this.recordSnapshot('Synced Media Vault Assets', 'manual_edit');
    this.notifyChange();
  }

  deleteMediaAsset(id: string): void {
    this.blueprintManager.deleteMediaAsset(id);
    this.recordSnapshot('Deleted Media Asset', 'manual_edit');
  }

  promoteMediaToHero(id: string): MediaVaultAsset | null {
    const picked = this.blueprintManager.promoteMediaToHero(id);
    if (picked) {
      this.syncCanvasWithBlueprint();
      this.recordSnapshot(`Set Hero Cover: ${picked.name}`, 'manual_edit');
    }
    return picked;
  }

  /**
   * Atomically replaces the active blueprint (e.g. from AI / MCP tool calls)
   * and re-renders the Template Engine + notifies Mobile/Desktop Studio listeners.
   */
  applyExternalBlueprint(nextBp: BusinessBlueprint, siteId?: string): void {
    const tplId = resolveTemplateEngineId(nextBp.templateId);
    this.isSyncingFromCanvas = true;
    try {
      this.blueprintManager.hydrate(nextBp);
      this.blueprintManager.setTemplateId(tplId);
      if (!this.adapter.isHeadless) {
        const rendered = renderTemplateEngine(tplId, this.blueprintManager.getBlueprint(), { siteId });
        this.adapter.setHtmlContent(rendered.fullHtml);
        this.adapter.sanitizeCanvas();
      }
      this.recordSnapshot('AI Assistant Update (MCP Tools)', 'ai_transform');
    } finally {
      this.isSyncingFromCanvas = false;
    }
    this.blueprintListeners.forEach((fn) => fn(this.blueprintManager.getBlueprint()));
    this.notifyChange();
  }

  applyMediaToSelected(url: string, alt?: string): boolean {
    const selected = this.adapter.getSelectedComponent();
    if (!selected) return false;
    const type = (selected.get('type') || '').toLowerCase();
    const tagName = (selected.get('tagName') || '').toLowerCase();
    const incomingIsVideo = isVideoMediaUrl(url);

    if (type === 'image' || tagName === 'img' || type === 'video' || tagName === 'video') {
      if ((incomingIsVideo && tagName === 'img') || (!incomingIsVideo && tagName === 'video')) {
        const attrs = (selected.getAttributes?.() || {}) as Record<string, string>;
        const styleToStr = (selected as unknown as { styleToString?: () => string }).styleToString;
        const styleAttr =
          attrs.style ||
          (typeof styleToStr === 'function' ? styleToStr.call(selected) : '') ||
          'width:100%;height:100%;object-fit:cover;display:block;';
        const replacementHtml = renderSmartMediaHtml({
          mediaKind: incomingIsVideo ? 'video' : 'image',
          src: url,
          alt: alt || attrs.alt || '',
          style: styleAttr,
          className: attrs.class,
          role: attrs['data-cuzmify-img-role'] as 'hero' | 'service' | 'gallery' | undefined,
          assetId: attrs['data-cuzmify-asset-id'],
          targetId: attrs['data-cuzmify-target-id'],
          controls: false,
        });
        if (typeof selected.replaceWith === 'function') {
          selected.replaceWith(replacementHtml);
        } else {
          selected.addAttributes({ src: url, ...(alt ? { alt } : {}) });
        }
      } else if (incomingIsVideo) {
        selected.addAttributes({
          src: url,
          autoplay: '',
          muted: '',
          loop: '',
          playsinline: '',
          controls: '',
          'data-cuzmify-media-kind': 'video',
        });
      } else {
        selected.addAttributes({
          src: url,
          ...(alt ? { alt } : {}),
          'data-cuzmify-media-kind': 'image',
        });
      }
    } else if (!incomingIsVideo) {
      selected.addStyle({
        'background-image': `url("${url}")`,
        'background-size': 'cover',
        'background-position': 'center',
      });
    } else {
      return false;
    }
    this.recordSnapshot('Applied Media to Canvas', 'manual_edit');
    this.notifyChange();
    return true;
  }

  applyImageToSelected(url: string, alt?: string): boolean {
    return this.applyMediaToSelected(url, alt);
  }

  generateWhatsAppLink(options: { type: 'booking' | 'order' | 'general'; targetId?: string; customMessage?: string }): string {
    return this.blueprintManager.generateWhatsAppLink(options);
  }

  resolveActionBinding(binding: ActionBinding): { url: string; previewLabel: string } {
    return this.blueprintManager.resolveActionBinding(binding);
  }

  formatCurrency(amount: number): string {
    return this.blueprintManager.formatCurrency(amount);
  }

  onBlueprintChange(listener: (bp: BusinessBlueprint) => void): () => void {
    return this.blueprintManager.onChange(listener);
  }

  private computeCanvasSyncKey(bp: BusinessBlueprint): string {
    const tplId = resolveTemplateEngineId(bp.templateId);
    const visKey = Object.entries(bp.sectionVisibility || {})
      .filter(([, v]) => v === false)
      .map(([k]) => k)
      .sort()
      .join(',');
    const injKey = Object.keys((bp.templateInjections?.[tplId] || bp.injections) || {})
      .sort()
      .join(',');
    return `${tplId}:${bp.updatedAt || ''}:${this.activeSiteId || ''}:${bp.modules?.services?.items?.length || 0}:${visKey}:${injKey}`;
  }

  public syncCanvasWithBlueprint(blueprint?: BusinessBlueprint): void {
    if (!this.adapter || this.isSyncingFromCanvas) return;
    // Headless mobile runtime renders directly from React blueprint state — zero hidden iframe DOM rebuild needed
    if (this.adapter.isHeadless) return;
    const bp = blueprint || this.blueprintManager.getBlueprint();

    // Lossless Template Engine path: always re-render cleanly from Blueprint unless raw custom GrapesJS blocks were inserted,
    // even if the iframe hasn't completed initial load or is rendered behind a full-screen Studio modal.
    if (!this.hasCustomCanvasBlocks && bp?.templateId) {
      const tplId = resolveTemplateEngineId(bp.templateId);
      const syncKey = this.computeCanvasSyncKey(bp);
      if (this.lastSyncedCanvasKey === syncKey) {
        return;
      }
      this.lastSyncedCanvasKey = syncKey;
      const rendered = renderTemplateEngine(tplId, bp, { siteId: this.activeSiteId || undefined });
      this.isSyncingFromCanvas = true;
      try {
        this.adapter.setHtmlContent(rendered.fullHtml);
        this.adapter.sanitizeCanvas();
      } finally {
        this.isSyncingFromCanvas = false;
      }
      return;
    }

    const profile = bp.profile;
    const services = bp.modules.services.items;
    const products = bp.modules.products.items;
    const currency = profile.currency || 'USD';
    const currencySymbol = SUPPORTED_CURRENCIES[currency]?.symbol || '$';
    const currencyRegex = /^(\$|€|£|₦|CA\$|A\$|AED|KSh|R)\s*(\d+(?:,\d+)?(?:\.\d+)?)/i;

    let modified = false;

    // ── 1. Direct Canvas Iframe DOM Synchronization (Instant UI Update) ──
    const doc = this.adapter.getDoc();
    if (doc) {
      // 1a. Business Name in Navbar & brand headers
      const brandElements = doc.querySelectorAll(
        '[data-cuzmify-field="business-name"], .brand-name, .cuzmify-brand-name, nav[data-cuzmify-type="navbar"] span:first-of-type, nav[data-brand] span:first-of-type'
      );
      brandElements.forEach((el) => {
        if (profile.name && el.textContent !== profile.name) {
          el.textContent = profile.name;
          modified = true;
        }
      });

      // 1b. Announcement Bar Brand Name
      const announcementSpans = doc.querySelectorAll('div span');
      announcementSpans.forEach((el) => {
        if (el.textContent && el.textContent.includes('✦') && el.textContent.toLowerCase().includes('luxury artistry')) {
          el.textContent = `✦ ${profile.name} Luxury Artistry`;
          modified = true;
        }
      });

      // 1c. WhatsApp Links on Canvas
      const waLinks = doc.querySelectorAll('a');
      waLinks.forEach((a) => {
        const action = a.getAttribute('data-cuzmify-action');
        const targetId = a.getAttribute('data-cuzmify-target-id');
        const href = a.getAttribute('href') || '';
        const text = (a.textContent || '').toLowerCase();

        if (action === 'whatsapp:booking' || (!action && href.includes('wa.me') && !text.includes('chat') && !text.includes('general'))) {
          const newUrl = this.blueprintManager.generateWhatsAppLink({ type: 'booking', targetId: targetId || undefined });
          if (a.getAttribute('href') !== newUrl) {
            a.setAttribute('href', newUrl);
            modified = true;
          }
        } else if (action === 'whatsapp:order') {
          const newUrl = this.blueprintManager.generateWhatsAppLink({ type: 'order', targetId: targetId || undefined });
          if (a.getAttribute('href') !== newUrl) {
            a.setAttribute('href', newUrl);
            modified = true;
          }
        } else if (action === 'whatsapp:general' || href.includes('wa.me') || text.includes('whatsapp')) {
          const newUrl = this.blueprintManager.generateWhatsAppLink({ type: 'general' });
          if (a.getAttribute('href') !== newUrl) {
            a.setAttribute('href', newUrl);
            modified = true;
          }
        }
      });

      // 1d. Prices & Currency Symbol Synchronization across all price tags in DOM
      const allElements = doc.querySelectorAll('span, p, div, h1, h2, h3, h4');
      allElements.forEach((el) => {
        const text = el.textContent?.trim() || '';
        const match = text.match(currencyRegex);
        if (match && el.children.length === 0) {
          const amount = match[2];
          const newFormatted = `${currencySymbol}${amount}`;
          if (text !== newFormatted) {
            el.textContent = newFormatted;
            modified = true;
          }
        }
      });

      // 1e. Booking Select Dropdowns Synchronization (DOM)
      const selects = doc.querySelectorAll('select');
      selects.forEach((sel) => {
        const optionsList = Array.from(sel.options);
        const isServiceSelect =
          sel.getAttribute('data-cuzmify-type') === 'service-select' ||
          optionsList.some(
            (opt) =>
              opt.text.includes('(') ||
              opt.text.includes('$') ||
              opt.text.includes('₦') ||
              opt.text.includes('€') ||
              opt.text.includes('£') ||
              opt.text.toLowerCase().includes('glam') ||
              opt.text.toLowerCase().includes('bridal') ||
              opt.text.toLowerCase().includes('suite')
          );

        if (isServiceSelect && services.length > 0) {
          sel.innerHTML = services
            .map(
              (srv) =>
                `<option value="${srv.id}">${srv.name} (${currencySymbol}${srv.price})</option>`
            )
            .join('');
          modified = true;
        }
      });
    }

    // ── 1f. Dynamic Services & Products Cards Sync (DOM + GrapesJS Component Model) ──
    const activeServices = services.filter((s) => s.enabled !== false);
    const activeProducts = products.filter((p) => p.enabled !== false);

    const buildServicesGridHtml = () =>
      activeServices
        .map((srv) => {
          const waUrl = this.blueprintManager.generateWhatsAppLink({ type: 'booking', targetId: srv.id });
          const imgHtml = srv.imageUrl
            ? `<div style="border-radius:14px;overflow:hidden;height:180px;margin-bottom:16px;">${renderSmartMediaHtml({
                src: srv.imageUrl,
                alt: srv.name,
                style: 'width:100%;height:100%;object-fit:cover;display:block;',
                role: 'service',
                targetId: srv.id,
              })}</div>`
            : '';
          return `<div data-cuzmify-target-id="${srv.id}" style="padding:24px;border-radius:20px;border:1px solid #E2E8F0;box-shadow:0 4px 24px rgba(0,0,0,0.05);background:#fff;display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              ${imgHtml}
              <div style="display:flex;justify-content:space-between;align-items:start;gap:12px;margin-bottom:12px;">
                <div>
                  <span style="font-size:9px;font-weight:700;text-transform:uppercase;color:#D97706;padding:3px 10px;border-radius:999px;background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.2);">${srv.tag || 'SIGNATURE'}</span>
                  <h3 data-cuzmify-field="service-name" style="font-size:1.05rem;font-weight:700;color:#1A202C;margin:10px 0 0;">${srv.name}</h3>
                </div>
                <span data-cuzmify-field="service-price" style="font-size:1.35rem;font-weight:900;color:#10B981;font-family:monospace;white-space:nowrap;">${currencySymbol}${srv.price}</span>
              </div>
              <p style="font-size:0.8rem;color:#64748B;line-height:1.65;margin-bottom:16px;">${srv.description || ''}</p>
            </div>
            <a href="${waUrl}" data-cuzmify-action="whatsapp:booking" data-cuzmify-target-id="${srv.id}" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:11px 16px;border-radius:12px;background:#0D5771;color:#fff;font-weight:700;font-size:0.78rem;text-decoration:none;box-sizing:border-box;">Book via WhatsApp →</a>
          </div>`;
        })
        .join('');

    const buildProductsSectionHtml = () => {
      const cardsHtml = activeProducts
        .map((prd) => {
          const waOrderUrl = this.blueprintManager.generateWhatsAppLink({ type: 'order', targetId: prd.id });
          const imgHtml = prd.imageUrl
            ? `<div style="border-radius:14px;overflow:hidden;aspect-ratio:1/1;margin-bottom:14px;background:#F1F5F9;">${renderSmartMediaHtml({
                src: prd.imageUrl,
                alt: prd.name,
                style: 'width:100%;height:100%;object-fit:cover;display:block;',
                targetId: prd.id,
              })}</div>`
            : '';
          return `<div data-cuzmify-target-id="${prd.id}" style="padding:20px;border-radius:20px;border:1px solid #E2E8F0;box-shadow:0 4px 24px rgba(0,0,0,0.05);background:#fff;display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              ${imgHtml}
              <div style="display:flex;justify-content:space-between;align-items:start;gap:10px;margin-bottom:8px;">
                <div>
                  <span style="font-size:9px;font-weight:700;text-transform:uppercase;color:#0D5771;padding:3px 9px;border-radius:999px;background:rgba(13,87,113,0.08);">${prd.category || 'FEATURED'}</span>
                  <h3 style="font-size:1rem;font-weight:700;color:#1A202C;margin:8px 0 0;">${prd.name}</h3>
                </div>
                <span style="font-size:1.25rem;font-weight:900;color:#10B981;font-family:monospace;white-space:nowrap;">${currencySymbol}${prd.price}</span>
              </div>
              <p style="font-size:0.78rem;color:#64748B;line-height:1.6;margin-bottom:14px;">${prd.description || ''}</p>
            </div>
            <a href="${waOrderUrl}" data-cuzmify-action="whatsapp:order" data-cuzmify-target-id="${prd.id}" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:11px 16px;border-radius:12px;background:#10B981;color:#fff;font-weight:700;font-size:0.78rem;text-decoration:none;box-sizing:border-box;">🛍️ Order on WhatsApp</a>
          </div>`;
        })
        .join('');

      return `<section id="products" data-cuzmify-type="products" style="padding:80px 48px;background:#F8FAFC;max-width:1200px;margin:0 auto;box-sizing:border-box;">
        <div style="max-width:1100px;margin:0 auto;">
          <div style="text-align:center;margin-bottom:48px;">
            <span style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.12em;color:#10B981;font-family:monospace;">Official Storefront</span>
            <h2 style="font-size:clamp(1.75rem,3.5vw,2.25rem);font-weight:800;color:#1A202C;margin:12px 0;font-family:'Playfair Display',serif;">Shop Featured Products</h2>
          </div>
          <div class="products-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:24px;">
            ${cardsHtml}
          </div>
        </div>
      </section>`;
    };

    try {
      const editor = (this.adapter as any).editor;
      const wrapper = editor?.getWrapper?.();

      if (activeServices.length > 0) {
        const servicesGridHtml = buildServicesGridHtml();
        if (doc) {
          const srvSec = doc.querySelector('section#services, [data-cuzmify-type="services"]');
          const gridEl = srvSec?.querySelector('div[style*="display:grid"], div[style*="display: grid"], .services-grid');
          if (gridEl) {
            gridEl.innerHTML = servicesGridHtml;
            modified = true;
          }
        }
        if (wrapper) {
          const srvComps = wrapper.find('section#services, [data-cuzmify-type="services"]');
          if (srvComps.length > 0) {
            const innerContainer = srvComps[0].components?.()?.models?.[0];
            const gridComp = innerContainer?.components?.()?.models?.[1] || srvComps[0].find('div')[2];
            if (gridComp) {
              gridComp.components(servicesGridHtml);
              modified = true;
            }
          }
        }
      }

      if (activeProducts.length > 0) {
        const fullProductsHtml = buildProductsSectionHtml();
        if (doc) {
          const existingPrd = doc.querySelector('section#products, [data-cuzmify-type="products"]');
          if (existingPrd) {
            existingPrd.outerHTML = fullProductsHtml;
            modified = true;
          } else {
            const srvSec = doc.querySelector('section#services, [data-cuzmify-type="services"]');
            if (srvSec) {
              srvSec.insertAdjacentHTML('afterend', fullProductsHtml);
              modified = true;
            }
          }
        }
        if (wrapper) {
          const prdComps = wrapper.find('section#products, [data-cuzmify-type="products"]');
          if (prdComps.length > 0) {
            prdComps[0].replaceWith(fullProductsHtml);
            modified = true;
          } else {
            const srvComps = wrapper.find('section#services, [data-cuzmify-type="services"]');
            if (srvComps.length > 0 && wrapper.components) {
              const allModels = wrapper.components().models || [];
              const srvIdx = allModels.indexOf(srvComps[0]);
              if (srvIdx >= 0) {
                wrapper.components().add(fullProductsHtml, { at: srvIdx + 1 });
              } else {
                wrapper.append(fullProductsHtml);
              }
              modified = true;
            }
          }
        }
      }
    } catch (syncGridErr) {
      console.warn('[EditorService] Catalog grid sync warning:', syncGridErr);
    }

    // ── 2. GrapesJS Component Tree Model Synchronization (Persistence) ──
    this.adapter.traverseComponents((comp) => {
      if (!comp) return;
      const attrs = comp.getAttributes?.() || {};
      const action = attrs['data-cuzmify-action'];
      const targetId = attrs['data-cuzmify-target-id'];
      const field = attrs['data-cuzmify-field'];
      const classes = (comp.getClasses?.() || []).join(' ');
      const href = attrs.href || '';
      const text = (comp.get?.('content') || comp.components?.()?.models?.[0]?.get?.('content') || '').trim();

      // Sync Select dropdown options in component tree
      if (comp.get?.('tagName')?.toLowerCase() === 'select' && services.length > 0) {
        const selectHtml = services
          .map(
            (srv) =>
              `<option value="${srv.id}">${srv.name} (${currencySymbol}${srv.price})</option>`
          )
          .join('');
        comp.components(selectHtml);
        modified = true;
      }

      // Sync Action links & WhatsApp
      if (action) {
        const newBinding = this.blueprintManager.resolveActionBinding({
          action: action as any,
          targetId,
          url: attrs.href,
        });

        if (newBinding.url && attrs.href !== newBinding.url) {
          comp.addAttributes({ href: newBinding.url });
          modified = true;
        }
      } else if (href.includes('wa.me')) {
        const newUrl = this.blueprintManager.generateWhatsAppLink({ type: 'booking' });
        comp.addAttributes({ href: newUrl });
        modified = true;
      }

      // Sync Brand Name
      if (field === 'business-name' || classes.includes('brand-name') || classes.includes('cuzmify-brand-name')) {
        if (profile.name && text !== profile.name) {
          comp.components(profile.name);
          comp.set('content', profile.name);
          const el = comp.getEl?.();
          if (el) el.textContent = profile.name;
          modified = true;
        }
      }

      // Sync Prices & Currency Symbols
      const match = text.match(currencyRegex);
      if (match) {
        const amount = match[2];
        const newFormatted = `${currencySymbol}${amount}`;
        if (text !== newFormatted) {
          comp.components(newFormatted);
          comp.set('content', newFormatted);
          const el = comp.getEl?.();
          if (el) el.textContent = newFormatted;
          modified = true;
        }
      }

      // Sync Phone & Email links
      if (attrs.href?.startsWith('tel:') && profile.phone) {
        const cleanPhone = profile.phone.replace(/[^\d+]/g, '');
        if (attrs.href !== `tel:${cleanPhone}`) {
          comp.addAttributes({ href: `tel:${cleanPhone}` });
          modified = true;
        }
      }

      if (attrs.href?.startsWith('mailto:') && profile.email) {
        if (attrs.href !== `mailto:${profile.email}`) {
          comp.addAttributes({ href: `mailto:${profile.email}` });
          modified = true;
        }
      }
    });

    if (modified) {
      this.adapter.triggerChange();
    }
  }

  // ── Persistence ───────────────────────────────────────────────────────────
  getActiveSiteId(): string | null {
    return this.activeSiteId;
  }

  saveToLocalStorage(projectId: string, theme?: string, userId?: string): boolean {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const bp = this.blueprintManager.getBlueprint();
    const res = writeStudioLocalSnapshot(window.localStorage, {
      projectId,
      userId,
      siteId: this.activeSiteId || undefined,
      theme: theme || this.currentTheme,
      blueprint: bp,
      grapesData: this.hasCustomCanvasBlocks ? this.adapter.getProjectData() : undefined,
      includeGrapesData: this.hasCustomCanvasBlocks,
    });
    if (!res.saved) {
      console.warn('[EditorService] Could not save to localStorage');
    }
    return res.saved;
  }

  // ── Database & Cloud Persistence ──────────────────────────────────────────
  async saveToDatabase(
    projectId: string,
    meta?: {
      businessName?: string;
      theme?: string;
      template?: string;
      category?: string;
      status?: string;
      subdomain?: string;
      liveUrl?: string;
    }
  ): Promise<boolean> {
    try {
      const blueprint = this.blueprintManager.getBlueprint();
      const { serialized, canUseKeepalive } = buildSlimSaveSitePayload({
        projectId,
        resolvedSiteId: this.activeSiteId || undefined,
        blueprint,
        businessName: meta?.businessName,
        theme: meta?.theme || this.currentTheme,
        template: meta?.template,
        category: meta?.category,
        status: meta?.status,
        subdomain: meta?.subdomain,
        liveUrl: meta?.liveUrl,
        includeCustomCanvas: this.hasCustomCanvasBlocks,
        htmlContent: this.hasCustomCanvasBlocks ? this.adapter.getHtml() : undefined,
        grapesData: this.hasCustomCanvasBlocks ? this.adapter.getProjectData() : undefined,
      });

      const res = await fetch('/api/sites/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: serialized,
        ...(canUseKeepalive ? { keepalive: true } : {}),
      });
      if (!res.ok) return false;
      const data = await res.json().catch(() => null);
      if (data?.site?.id) {
        this.activeSiteId = data.site.id;
      }
      return Boolean(data?.success ?? true);
    } catch (err) {
      console.warn('[EditorService] Cloud database save warning:', err);
      return false;
    }
  }

  async loadFromDatabase(
    projectId: string,
    opts?: { allowFallback?: boolean; forceFresh?: boolean }
  ): Promise<{
    loaded: boolean;
    siteId?: string;
    theme?: string;
    name?: string;
    blueprint?: BusinessBlueprint;
  }> {
    try {
      const data = await fetchStudioSitePayload(projectId, { forceFresh: opts?.forceFresh });
      if (!data) return { loaded: false };
      const sites = Array.isArray(data?.sites) ? data.sites : [];
      const exactMatch = sites.find((s: any) => s.id === projectId);
      const site = exactMatch || (opts?.allowFallback !== false ? sites[0] : undefined);
      if (!site) return { loaded: false };

      this.activeSiteId = site.id;

      if (site.theme) {
        this.currentTheme = site.theme as ThemeName;
      }

      this.isRestoringState = true;
      try {
        if (site.grapesData && !site.blueprintData) {
          try {
            const parsed = typeof site.grapesData === 'string' ? JSON.parse(site.grapesData) : site.grapesData;
            if (parsed?.blueprint) {
              this.blueprintManager.hydrate(parsed.blueprint);
            }
          } catch {
            // ignore
          }
        }

        if (site.blueprintData) {
          this.blueprintManager.hydrate(site.blueprintData);
        }

        // If site has a saved business name, ensure profile is in sync without touching updatedAt
        if (site.name && site.name !== 'Gmakeup Studio' && site.name !== 'Glory Beauty Studio') {
          const currentBp = this.blueprintManager.getBlueprint();
          if (!currentBp.profile.name || currentBp.profile.name === 'Gmakeup Studio' || currentBp.profile.name === 'My Business Studio') {
            currentBp.profile.name = site.name;
          }
        }
      } finally {
        this.isRestoringState = false;
      }

      const hydratedBp = this.blueprintManager.getBlueprint();
      const activeName = hydratedBp.profile.name || site.name;

      // 1. Custom non-template GrapesJS project data (only when present and blueprint isn't driving the template)
      if (site.grapesData && !site.blueprintData) {
        try {
          const parsed = typeof site.grapesData === 'string' ? JSON.parse(site.grapesData) : site.grapesData;
          if (parsed && (parsed.pages || parsed.styles || parsed.components)) {
            this.hasCustomCanvasBlocks = true;
            this.adapter.loadProjectData(parsed);
            this.adapter.sanitizeCanvas();
            this.recordSnapshot('Loaded from Cloud Database', 'initial', site.theme as ThemeName);
            return { loaded: true, siteId: site.id, theme: site.theme, name: activeName, blueprint: hydratedBp };
          }
        } catch {
          // Fall through to blueprint / htmlContent
        }
      }

      // 2. Render cleanly from authoritative blueprintData so services, photos & copy never drift behind stale grapesData/htmlContent
      if (site.blueprintData) {
        this.hasCustomCanvasBlocks = false;
        if (!this.adapter.isHeadless) {
          const tplId = resolveTemplateEngineId(hydratedBp.templateId || site.templateId);
          const rendered = renderTemplateEngine(tplId, hydratedBp, { siteId: site.id });
          this.isSyncingFromCanvas = true;
          try {
            this.adapter.setHtmlContent(rendered.fullHtml);
            this.adapter.sanitizeCanvas();
          } finally {
            this.isSyncingFromCanvas = false;
          }
          this.lastSyncedCanvasKey = this.computeCanvasSyncKey(hydratedBp);
        }
        this.blueprintListeners.forEach((fn) => fn(hydratedBp));
        this.recordSnapshot('Loaded from Blueprint', 'initial', site.theme as ThemeName);
        return { loaded: true, siteId: site.id, theme: site.theme, name: activeName, blueprint: hydratedBp };
      }

      // 3. Fallback to saved htmlContent
      if (site.htmlContent && site.htmlContent.length > 50) {
        if (!this.adapter.isHeadless) {
          this.isSyncingFromCanvas = true;
          try {
            this.adapter.setHtmlContent(site.htmlContent);
            this.adapter.sanitizeCanvas();
          } finally {
            this.isSyncingFromCanvas = false;
          }
        }
        this.blueprintListeners.forEach((fn) => fn(hydratedBp));
        this.recordSnapshot('Loaded from Cloud Database', 'initial', site.theme as ThemeName);
        return { loaded: true, siteId: site.id, theme: site.theme, name: activeName, blueprint: hydratedBp };
      }

      return { loaded: false };
    } catch {
      return { loaded: false };
    }
  }

  /**
   * Pulls the latest cloud blueprint on demand (e.g. Refresh button or cross-device / MCP sync)
   * and synchronizes both React state and Desktop/Mobile preview surfaces.
   */
  async refreshFromCloud(projectId: string): Promise<{
    refreshed: boolean;
    updated: boolean;
    siteId?: string;
    theme?: string;
    name?: string;
    blueprint?: BusinessBlueprint;
  }> {
    const prevBp = this.blueprintManager.getBlueprint();
    const prevStamp = `${resolveTemplateEngineId(prevBp?.templateId)}:${prevBp?.updatedAt || ''}`;
    this.lastSyncedCanvasKey = '';
    const targetId = this.activeSiteId || projectId;
    const res = await this.loadFromDatabase(targetId, { allowFallback: true, forceFresh: true });
    if (!res.loaded || !res.blueprint) {
      return { refreshed: false, updated: false };
    }
    const nextStamp = `${resolveTemplateEngineId(res.blueprint.templateId)}:${res.blueprint.updatedAt || ''}`;
    return {
      refreshed: true,
      updated: nextStamp !== prevStamp,
      siteId: res.siteId,
      theme: res.theme,
      name: res.name,
      blueprint: res.blueprint,
    };
  }

  /**
   * Checks whether Cloud DB holds a strictly newer blueprint (e.g. edited from Mobile or MCP)
   * and hydrates it only when newer so clean background tabs never drift out of sync.
   */
  async syncIfCloudNewer(projectId: string): Promise<{
    synced: boolean;
    siteId?: string;
    theme?: string;
    name?: string;
    blueprint?: BusinessBlueprint;
  }> {
    try {
      const targetId = this.activeSiteId || projectId;
      const data = await fetchStudioSitePayload(targetId, { forceFresh: true });
      if (!data) return { synced: false };
      const sites = Array.isArray(data?.sites) ? data.sites : [];
      const site = sites.find((s: any) => s.id === targetId) || sites[0];
      if (!site?.blueprintData) return { synced: false };

      const cloudBp = typeof site.blueprintData === 'string' ? JSON.parse(site.blueprintData) : site.blueprintData;
      const localBp = this.blueprintManager.getBlueprint();
      const cloudTime = cloudBp?.updatedAt ? Date.parse(cloudBp.updatedAt) : 0;
      const localTime = localBp?.updatedAt ? Date.parse(localBp.updatedAt) : 0;
      const cloudTpl = resolveTemplateEngineId(cloudBp?.templateId || site.templateId);
      const localTpl = resolveTemplateEngineId(localBp?.templateId);

      if ((cloudTime > 0 && cloudTime > localTime) || (cloudTime >= localTime && cloudTpl !== localTpl)) {
        const full = await this.refreshFromCloud(site.id || targetId);
        if (full.refreshed && full.blueprint) {
          return {
            synced: true,
            siteId: full.siteId,
            theme: full.theme,
            name: full.name,
            blueprint: full.blueprint,
          };
        }
      }
      return { synced: false };
    } catch {
      return { synced: false };
    }
  }

  loadFromLocalStorage(
    projectId: string,
    userId?: string
  ): {
    loaded: boolean;
    siteId?: string;
    theme?: string;
    name?: string;
    snapshot?: StudioLocalSnapshot;
  } {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return { loaded: false };
      const snap = readStudioLocalSnapshot(window.localStorage, projectId, userId);
      if (!snap) return { loaded: false };

      if (snap.siteId) {
        this.activeSiteId = snap.siteId;
      } else if (projectId && projectId !== 'proj_default') {
        this.activeSiteId = projectId;
      }

      if (snap.theme) {
        this.currentTheme = snap.theme as ThemeName;
      }

      this.isRestoringState = true;
      try {
        if (snap.blueprint) {
          this.blueprintManager.hydrate(snap.blueprint);
        }

        if (snap.businessName && snap.businessName !== 'Gmakeup Studio' && snap.businessName !== 'Glory Beauty Studio') {
          const bp = this.blueprintManager.getBlueprint();
          if (!bp.profile.name || bp.profile.name === 'Gmakeup Studio' || bp.profile.name === 'My Business Studio') {
            bp.profile.name = snap.businessName;
          }
        }
      } finally {
        this.isRestoringState = false;
      }

      const hydratedBp = this.blueprintManager.getBlueprint();
      const activeName = hydratedBp.profile.name || snap.businessName;

      if (snap.grapesData) {
        this.hasCustomCanvasBlocks = true;
        if (!this.adapter.isHeadless) {
          this.adapter.loadProjectData(snap.grapesData);
          this.adapter.sanitizeCanvas();
        }
        this.recordSnapshot('Loaded from LocalStorage', 'initial', snap.theme as ThemeName);
        return { loaded: true, siteId: this.activeSiteId || undefined, theme: snap.theme, name: activeName, snapshot: snap };
      }

      if (snap.blueprint) {
        this.hasCustomCanvasBlocks = false;
        if (!this.adapter.isHeadless) {
          const tplId = resolveTemplateEngineId(hydratedBp.templateId);
          const rendered = renderTemplateEngine(tplId, hydratedBp, { siteId: this.activeSiteId || projectId });
          this.isSyncingFromCanvas = true;
          try {
            this.adapter.setHtmlContent(rendered.fullHtml);
            this.adapter.sanitizeCanvas();
          } finally {
            this.isSyncingFromCanvas = false;
          }
          this.lastSyncedCanvasKey = this.computeCanvasSyncKey(hydratedBp);
        }
        this.recordSnapshot('Loaded from LocalStorage Blueprint', 'initial', snap.theme as ThemeName);
        return { loaded: true, siteId: this.activeSiteId || undefined, theme: snap.theme, name: activeName, snapshot: snap };
      }

      if (snap.html && typeof snap.html === 'string' && snap.html.length > 50) {
        this.adapter.setHtmlContent(snap.html);
        this.adapter.sanitizeCanvas();
        this.recordSnapshot('Loaded from LocalStorage', 'initial', snap.theme as ThemeName);
        return { loaded: true, siteId: this.activeSiteId || undefined, theme: snap.theme, name: activeName, snapshot: snap };
      }

      return { loaded: false };
    } catch {
      return { loaded: false };
    }
  }

  getProjectData(): Record<string, unknown> {
    return this.adapter.getProjectData();
  }

  loadProjectData(data: Record<string, unknown>): void {
    this.adapter.loadProjectData(data);
    this.adapter.sanitizeCanvas();
    this.recordSnapshot('Loaded Project Data', 'manual_edit');
  }

  loadHtml(html: string, description = 'Applied HTML update', source: HistorySnapshot['source'] = 'ai_transform', themeOverride?: ThemeName): void {
    this.adapter.setHtmlContent(html);
    this.adapter.sanitizeCanvas();
    this.recordSnapshot(description, source, themeOverride);
    this.notifyChange();
  }

  resetToDefaultTemplate(projectId: string, initialHtml: string): void {
    try {
      localStorage.removeItem(`cuzmify_project_${projectId}`);
    } catch {}
    this.adapter.setHtmlContent(initialHtml);
    this.adapter.sanitizeCanvas();
    this.historyManager.clear();
    this.recordSnapshot('Reset to Default Template', 'initial');
    this.notifyChange();
  }

  sanitizeCanvas(): void {
    this.adapter.sanitizeCanvas();
  }

  // ── Viewport ──────────────────────────────────────────────────────────────
  setDevice(device: 'desktop' | 'tablet' | 'mobile'): void {
    this.adapter.setDevice(device);
  }

  getDevice(): string {
    return this.adapter.getDevice();
  }

  // ── Theme ─────────────────────────────────────────────────────────────────
  applyTheme(name: ThemeName): void {
    this.currentTheme = name;
    this.themeEngine.applyTheme(name);
    this.recordSnapshot(`Changed theme to ${name}`, 'theme_change', name);
    this.notifyChange();
  }

  getAvailableThemes(): ThemeName[] {
    return this.themeEngine.getAvailableThemes();
  }

  // ── Selection ─────────────────────────────────────────────────────────────
  getSelectedComponentType(): string | null {
    const comp = this.adapter.getSelectedComponent();
    if (!comp) return null;
    const model = comp as { get: (k: string) => string };
    return model.get('type') ?? model.get('tagName') ?? null;
  }

  getSelectedComponentTraits(): Record<string, string> {
    const comp = this.adapter.getSelectedComponent();
    if (!comp) return {};
    const model = comp as { getAttributes?: () => Record<string, string> };
    return typeof model.getAttributes === 'function' ? model.getAttributes() : {};
  }

  updateTrait(name: string, value: string): void {
    this.adapter.updateSelectedTrait(name, value);
    this.handleDebouncedChange(`Updated ${name}`, 'manual_edit');
  }

  updateSelectedTrait(name: string, value: string): void {
    this.adapter.updateSelectedTrait(name, value);
    this.handleDebouncedChange(`Updated ${name}`, 'manual_edit');
  }

  updateStyle(prop: string, value: string): void {
    this.adapter.updateSelectedStyle(prop, value);
    this.handleDebouncedChange(`Updated style ${prop}`, 'manual_edit');
  }

  updateSelectedStyle(prop: string, value: string): void {
    this.adapter.updateSelectedStyle(prop, value);
    this.handleDebouncedChange(`Updated style ${prop}`, 'manual_edit');
  }

  getSelectedStyle(prop: string): string {
    return this.adapter.getSelectedStyle(prop);
  }

  getAllSelectedStyles(): Record<string, string> {
    return this.adapter.getAllSelectedStyles();
  }

  getSelectedElementDetails(): {
    id?: string;
    tagName: string;
    type?: string;
    text?: string;
    href?: string;
    classes?: string;
    htmlSnippet?: string;
  } | null {
    if (this.adapter.isHeadless && this.reactSelectedEl) {
      const el = this.reactSelectedEl;
      const tagName = el.tagName.toLowerCase();
      const slotAttr =
        el.getAttribute('data-cuzmify-slot') ||
        el.closest?.('[data-cuzmify-slot]')?.getAttribute('data-cuzmify-slot') ||
        '';
      const id =
        el.getAttribute('id') ||
        el.getAttribute('data-cuzmify-section-id') ||
        (slotAttr ? `slot:${slotAttr}` : '') ||
        el.getAttribute('data-cuzmify-field') ||
        el.getAttribute('data-cuzmify-type') ||
        tagName;
      return {
        id,
        tagName,
        type:
          el.getAttribute('data-cuzmify-field') ||
          (slotAttr ? `slot:${slotAttr}` : '') ||
          el.getAttribute('data-cuzmify-type') ||
          tagName,
        text: (el.textContent || '').trim().slice(0, 100),
        href: el.getAttribute('href') || '',
        classes: el.className && typeof el.className === 'string' ? el.className : '',
        htmlSnippet: (el.outerHTML || '').slice(0, 1000),
      };
    }

    const comp = this.adapter.getSelectedComponent() as any;
    if (!comp) return null;

    const tagName = (comp.get?.('tagName') || comp.get?.('type') || 'div').toLowerCase();
    const attrs = typeof comp.getAttributes === 'function' ? comp.getAttributes() : {};
    let id = attrs.id || comp.getId?.() || '';
    const href = attrs.href || comp.get?.('attributes')?.href || '';
    const classes = comp.getClasses?.()?.join(' ') || attrs.class || '';
    const text = comp.getEl?.()?.textContent?.trim() || '';

    // Ensure the component has a unique ID attribute so it can be targeted pinpointed
    if (!id || !attrs.id) {
      const generatedId = `cuzmify-target-${Math.random().toString(36).substring(2, 7)}`;
      if (typeof comp.addAttributes === 'function') {
        comp.addAttributes({ id: generatedId });
        id = generatedId;
      }
    }

    let htmlSnippet = '';
    try {
      htmlSnippet = comp.toHTML?.() || '';
    } catch {}

    return {
      id,
      tagName,
      type: comp.get?.('type') || tagName,
      text: text.slice(0, 100),
      href,
      classes,
      htmlSnippet: htmlSnippet.slice(0, 1000),
    };
  }

  getSelectedElementDom(): HTMLElement | null {
    if (this.adapter.isHeadless) {
      return this.reactSelectedEl;
    }
    const comp = this.adapter.getSelectedComponent() as any;
    return (comp?.getEl?.() as HTMLElement | undefined) || null;
  }

  replaceSelectedComponent(newHtml: string): boolean {
    const success = this.adapter.replaceSelectedComponent(newHtml);
    if (success) {
      this.recordSnapshot('Replaced element via AI', 'ai_transform');
      this.notifyChange();
    }
    return success;
  }

  private syncSectionOrderToBlueprint(): void {
    const sections = this.adapter.getSectionsList();
    const knownIds = new Set(['hero', 'services', 'portfolio', 'custom', 'testimonials', 'faq', 'booking']);
    const order: string[] = [];
    for (const sec of sections) {
      const rawKey =
        sec.domId ||
        (sec.cuzmifyType === 'custom-section' ? 'custom' : sec.cuzmifyType) ||
        sec.id;
      const normalized = rawKey === 'gallery' ? 'portfolio' : rawKey;
      if (knownIds.has(normalized) && !order.includes(normalized)) {
        order.push(normalized);
      }
    }
    if (order.length < 2) return;
    const bp = this.blueprintManager.getBlueprint();
    const tplId = resolveTemplateEngineId(bp.templateId);
    const prevScoped = bp.templateDesignOverrides?.[tplId] || bp.designOverrides || {};
    bp.designOverrides = { ...prevScoped, sectionOrder: order };
    bp.templateDesignOverrides = {
      ...(bp.templateDesignOverrides || {}),
      [tplId]: { ...prevScoped, sectionOrder: order },
    };
    bp.updatedAt = new Date().toISOString();
  }

  // ── Section Re-ordering APIs ──────────────────────────────────────────────
  getSectionsList(): {
    id: string;
    domId?: string;
    cuzmifyType?: string;
    slotId?: string;
    tagName?: string;
    type: string;
    name: string;
    index: number;
  }[] {
    return this.adapter.getSectionsList();
  }

  moveSectionUp(index: number): void {
    this.adapter.moveSectionUp(index);
    this.syncSectionOrderToBlueprint();
    this.recordSnapshot('Moved section up', 'section_reorder');
    this.notifyChange();
  }

  moveSectionDown(index: number): void {
    this.adapter.moveSectionDown(index);
    this.syncSectionOrderToBlueprint();
    this.recordSnapshot('Moved section down', 'section_reorder');
    this.notifyChange();
  }

  moveSectionTo(fromIndex: number, toIndex: number): void {
    this.adapter.moveSectionTo(fromIndex, toIndex);
    this.syncSectionOrderToBlueprint();
    this.recordSnapshot('Reordered section', 'section_reorder');
    this.notifyChange();
  }

  private applySectionRemovalToBlueprint(
    target: {
      domId?: string;
      cuzmifyType?: string;
      slotId?: string;
      tagName?: string;
      sectionId?: string;
      id?: string;
    },
    skipCanvasResync = false
  ): boolean {
    const bp: BusinessBlueprint = JSON.parse(JSON.stringify(this.blueprintManager.getBlueprint()));
    const activeTpl = resolveTemplateEngineId(bp.templateId);
    const semanticId = target.domId || target.cuzmifyType || target.tagName || target.id || '';
    const normalized =
      semanticId === 'gallery'
        ? 'portfolio'
        : semanticId === 'nav'
          ? 'navbar'
          : semanticId;

    let changed = false;

    if (
      ['hero', 'services', 'products', 'portfolio', 'custom', 'testimonials', 'faq', 'booking', 'navbar', 'footer'].includes(
        normalized
      )
    ) {
      bp.sectionVisibility = { ...(bp.sectionVisibility || {}), [normalized]: false };
      if (normalized === 'navbar') {
        const tplId = resolveTemplateEngineId(bp.templateId);
        const prevOv = bp.templateDesignOverrides?.[tplId] || bp.designOverrides || {};
        const nextOv = { ...prevOv, navStyle: 'none' as const };
        bp.designOverrides = nextOv;
        bp.templateDesignOverrides = { ...(bp.templateDesignOverrides || {}), [tplId]: nextOv };
      }
      changed = true;
    }

    const customMatchId = target.sectionId || target.domId;
    if (
      target.cuzmifyType === 'custom-section' ||
      (customMatchId && (bp.customSections || []).some((s) => s.id === customMatchId))
    ) {
      const beforeLen = (bp.customSections || []).length;
      bp.customSections = (bp.customSections || []).filter((s) => s.id !== customMatchId);
      if (bp.customSections.length === 0) {
        bp.sectionVisibility = { ...(bp.sectionVisibility || {}), custom: false };
      }
      if (bp.customSections.length !== beforeLen) changed = true;
    }

    const slotToClear =
      target.slotId ||
      (target.cuzmifyType === 'footer' || target.tagName === 'footer' ? 'footer' : undefined);
    if (slotToClear) {
      if (slotToClear === 'footer') {
        bp.sectionVisibility = { ...(bp.sectionVisibility || {}), footer: false };
        changed = true;
      }
      if (bp.injections && slotToClear in bp.injections) {
        const nextInj = { ...bp.injections };
        delete (nextInj as Record<string, string | undefined>)[slotToClear];
        bp.injections = nextInj;
        changed = true;
      }
      if (bp.templateInjections?.[activeTpl] && slotToClear in bp.templateInjections[activeTpl]) {
        const nextTplInj = { ...bp.templateInjections[activeTpl] };
        delete (nextTplInj as Record<string, string | undefined>)[slotToClear];
        bp.templateInjections = {
          ...bp.templateInjections,
          [activeTpl]: nextTplInj,
        };
        changed = true;
      }
    }

    if (!changed) return false;

    bp.updatedAt = new Date().toISOString();
    this.isRemovingSection = true;
    try {
      // Hydrate without double-rebuilding the canvas when GrapesJS already removed the node
      this.blueprintManager.hydrate(bp);
      const hydrated = this.blueprintManager.getBlueprint();
      if (skipCanvasResync) {
        this.lastSyncedCanvasKey = this.computeCanvasSyncKey(hydrated);
      } else {
        this.lastSyncedCanvasKey = '';
        this.syncCanvasWithBlueprint(hydrated);
      }
      this.blueprintListeners.forEach((fn) => fn(hydrated));
      this.recordSnapshot('Removed section', 'section_reorder');
      this.notifyChange();
    } finally {
      this.isRemovingSection = false;
    }
    return true;
  }

  removeSection(index: number): void {
    const target = this.adapter.getSectionsList()[index];
    this.isRemovingSection = true;
    try {
      this.adapter.removeSection(index);
    } finally {
      this.isRemovingSection = false;
    }
    if (target) {
      const persisted = this.applySectionRemovalToBlueprint(target, true);
      if (persisted) return;
    }
    this.recordSnapshot('Removed section', 'section_reorder');
    this.notifyChange();
  }

  removeSectionByDescriptor(descriptor: {
    sectionKey: string;
    customSectionId?: string;
    slotId?: string;
    pageSlug?: string;
  }): void {
    if (descriptor.pageSlug) {
      const bp: BusinessBlueprint = JSON.parse(JSON.stringify(this.blueprintManager.getBlueprint()));
      const slugLower = descriptor.pageSlug.toLowerCase();

      if (descriptor.sectionKey === 'booking') {
        let changed = false;
        bp.pages = (bp.pages || []).map((pg) => {
          if (pg.slug.toLowerCase() !== slugLower) return pg;
          if (pg.includeBookingForm) {
            changed = true;
            return { ...pg, includeBookingForm: false };
          }
          return pg;
        });
        if (changed) {
          this.commitBlueprintSectionChange(bp, 'Removed Booking Form from page', 'section_reorder');
        }
        return;
      }

      if (descriptor.customSectionId) {
        let removed = false;
        let removedTitle = 'section';
        bp.pages = (bp.pages || []).map((pg) => {
          if (pg.slug.toLowerCase() !== slugLower) return pg;
          const prev = pg.sections || [];
          const found = prev.find((s) => s.id === descriptor.customSectionId);
          if (found?.title) removedTitle = found.title;
          const next = prev.filter((s) => s.id !== descriptor.customSectionId);
          if (next.length !== prev.length) removed = true;
          return { ...pg, sections: next };
        });
        if (removed) {
          this.commitBlueprintSectionChange(bp, `Removed "${removedTitle}"`, 'section_reorder');
        }
        return;
      }

      if (descriptor.sectionKey === 'subpage-hero') {
        // Page header cannot be removed standalone; delete the page via Page Settings instead.
        return;
      }
    }

    if (descriptor.slotId) {
      this.applySectionRemovalToBlueprint(
        {
          domId: `slot:${descriptor.slotId}`,
          slotId: descriptor.slotId,
          cuzmifyType: 'slot',
        },
        false
      );
      return;
    }

    if (descriptor.sectionKey === 'hero') {
      const currentBp = this.blueprintManager.getBlueprint();
      if (currentBp.bespokeHero?.html?.trim()) {
        const nextBp: BusinessBlueprint = JSON.parse(JSON.stringify(currentBp));
        delete nextBp.bespokeHero;
        nextBp.updatedAt = new Date().toISOString();
        this.applyExternalBlueprint(nextBp);
        return;
      }
    }

    if (descriptor.sectionKey === 'custom' && descriptor.customSectionId) {
      this.applySectionRemovalToBlueprint(
        {
          domId: descriptor.customSectionId,
          sectionId: descriptor.customSectionId,
          cuzmifyType: 'custom-section',
        },
        false
      );
      return;
    }
    this.applySectionRemovalToBlueprint(
      {
        domId: descriptor.sectionKey,
        cuzmifyType: descriptor.sectionKey,
        slotId: descriptor.sectionKey === 'footer' ? 'footer' : undefined,
        tagName: descriptor.sectionKey === 'navbar' ? 'nav' : descriptor.sectionKey === 'footer' ? 'footer' : 'section',
      },
      false
    );
  }

  selectSectionByDomId(domId?: string, sectionKey?: string): void {
    if (this.adapter.isHeadless) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cuzmify:focus-section', { detail: { domId, sectionKey } }));
      }
      return;
    }
    const sections = this.adapter.getSectionsList();
    const idx = sections.findIndex((s) => {
      if (domId && s.domId === domId) return true;
      if (sectionKey === 'navbar' && (s.cuzmifyType === 'navbar' || s.tagName === 'nav')) return true;
      if (sectionKey === 'footer' && (s.cuzmifyType === 'footer' || s.tagName === 'footer' || s.slotId === 'footer')) return true;
      if (sectionKey && (s.domId === sectionKey || s.cuzmifyType === sectionKey)) return true;
      return false;
    });
    if (idx >= 0) {
      this.adapter.selectSectionByIndex(idx);
    }
  }

  selectSectionByIndex(index: number): void {
    this.adapter.selectSectionByIndex(index);
  }

  deselect(): void {
    this.reactSelectedEl = null;
    this.adapter.deselectAll();
    if (this.adapter.isHeadless && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('cuzmify:clear-selection'));
    }
  }

  private commitBlueprintSectionChange(nextBp: BusinessBlueprint, snapshotLabel: string, kind: 'section_reorder' | 'block_insert'): void {
    nextBp.updatedAt = new Date().toISOString();
    this.lastSyncedCanvasKey = '';
    this.blueprintManager.hydrate(nextBp);
    const hydrated = this.blueprintManager.getBlueprint();
    this.syncCanvasWithBlueprint(hydrated);
    this.blueprintListeners.forEach((fn) => fn(hydrated));
    this.recordSnapshot(snapshotLabel, kind);
    this.notifyChange();
  }

  reorderBlueprintSections(nextOrder: string[]): void {
    const nextBp: BusinessBlueprint = JSON.parse(JSON.stringify(this.blueprintManager.getBlueprint()));
    const tplId = resolveTemplateEngineId(nextBp.templateId);
    const prevScoped = nextBp.templateDesignOverrides?.[tplId] || nextBp.designOverrides || {};
    nextBp.designOverrides = { ...prevScoped, sectionOrder: nextOrder };
    nextBp.templateDesignOverrides = {
      ...(nextBp.templateDesignOverrides || {}),
      [tplId]: { ...prevScoped, sectionOrder: nextOrder },
    };
    this.commitBlueprintSectionChange(nextBp, 'Reordered sections', 'section_reorder');
  }

  moveCanonicalSection(fromKey: string, toKey: string): void {
    if (!fromKey || !toKey || fromKey === toKey) return;
    const currentBp = this.blueprintManager.getBlueprint();
    const reorderable = buildCanonicalPageSections(currentBp).filter((s) => s.reorderable);
    const fromItem = reorderable.find((s) => s.key === fromKey);
    const toItem = reorderable.find((s) => s.key === toKey);
    if (!fromItem || !toItem) return;

    // Reordering two custom sections relative to each other
    if (fromItem.customSectionId && toItem.customSectionId) {
      const nextBp: BusinessBlueprint = JSON.parse(JSON.stringify(currentBp));
      const list = [...(nextBp.customSections || [])];
      const fIdx = list.findIndex((s) => s.id === fromItem.customSectionId);
      const tIdx = list.findIndex((s) => s.id === toItem.customSectionId);
      if (fIdx >= 0 && tIdx >= 0 && fIdx !== tIdx) {
        const [moved] = list.splice(fIdx, 1);
        list.splice(tIdx, 0, moved);
        nextBp.customSections = list;
        this.commitBlueprintSectionChange(nextBp, `Reordered "${fromItem.label}"`, 'section_reorder');
      }
      return;
    }

    // Reordering distinct body section keys
    const activeKeys: string[] = [];
    for (const s of reorderable) {
      if (!activeKeys.includes(s.sectionKey)) activeKeys.push(s.sectionKey);
    }
    const fromKeyIdx = activeKeys.indexOf(fromItem.sectionKey);
    const toKeyIdx = activeKeys.indexOf(toItem.sectionKey);
    if (fromKeyIdx < 0 || toKeyIdx < 0 || fromKeyIdx === toKeyIdx) return;

    const nextActive = [...activeKeys];
    const [movedKey] = nextActive.splice(fromKeyIdx, 1);
    nextActive.splice(toKeyIdx, 0, movedKey);
    const remaining = CANONICAL_BODY_ORDER.filter((k) => !nextActive.includes(k));
    this.reorderBlueprintSections([...nextActive, ...remaining]);
  }

  moveSubPageSection(pageSlug: string, fromKey: string, toKey: string): void {
    if (!pageSlug || !fromKey || !toKey || fromKey === toKey) return;
    const fromId = fromKey.startsWith('custom:') ? fromKey.slice(7) : fromKey;
    const toId = toKey.startsWith('custom:') ? toKey.slice(7) : toKey;
    if (!fromId || !toId || fromId === toId) return;

    const nextBp: BusinessBlueprint = JSON.parse(JSON.stringify(this.blueprintManager.getBlueprint()));
    const page = (nextBp.pages || []).find((p) => p.slug.toLowerCase() === pageSlug.toLowerCase());
    if (!page || !Array.isArray(page.sections)) return;

    const list = [...page.sections];
    const fIdx = list.findIndex((s) => s.id === fromId);
    const tIdx = list.findIndex((s) => s.id === toId);
    if (fIdx < 0 || tIdx < 0 || fIdx === tIdx) return;

    const [moved] = list.splice(fIdx, 1);
    list.splice(tIdx, 0, moved);
    page.sections = list;
    this.commitBlueprintSectionChange(
      nextBp,
      `Reordered "${moved.title || 'section'}" on ${page.title}`,
      'section_reorder'
    );
  }

  addSubPage(rawTitle: string): BlueprintPage | null {
    const cleanTitle = rawTitle.trim();
    if (!cleanTitle) return null;
    const bp: BusinessBlueprint = JSON.parse(JSON.stringify(this.blueprintManager.getBlueprint()));
    const existing = bp.pages || [];

    const baseSlug = cleanTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'page';
    const taken = new Set(['home', 'index', ...existing.map((p) => p.slug.toLowerCase())]);
    let slug = baseSlug;
    let suffix = 2;
    while (taken.has(slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }

    const firstImg = (bp.mediaVault || []).find((m) => m.mediaKind !== 'video' && !isVideoMediaUrl(m.url)) || (bp.mediaVault || [])[0];
    const imageUrl = firstImg ? getAssetRenderSource(firstImg) || firstImg.url : '';
    const brandName = bp.profile?.name || 'Our Brand';

    const newPage: BlueprintPage = {
      id: `page_${Date.now().toString(36)}`,
      slug,
      title: cleanTitle,
      navLabel: cleanTitle,
      showInNav: true,
      eyebrow: brandName,
      subtitle: `Explore ${cleanTitle.toLowerCase()} from ${brandName}.`,
      includeBookingForm: true,
      sections: [
        {
          id: `sec_${slug}_story_${Date.now().toString(36)}`,
          eyebrow: cleanTitle,
          title: `More About ${brandName}`,
          subtitle: 'Crafted with intention, care, and attention to every detail.',
          body: bp.profile?.bio || 'Share your story, policies, pricing details, or philosophy here.',
          layout: 'split_feature',
          mediaSide: 'left',
          imageUrl,
          ctaText: 'Book a Session',
          ctaHref: '#booking',
        },
      ],
    };

    bp.pages = [...existing, newPage];
    this.commitBlueprintSectionChange(bp, `Created "${cleanTitle}" page`, 'block_insert');
    return newPage;
  }

  deleteSubPage(slug: string): void {
    if (!slug) return;
    const bp: BusinessBlueprint = JSON.parse(JSON.stringify(this.blueprintManager.getBlueprint()));
    const prev = bp.pages || [];
    const target = prev.find((p) => p.slug.toLowerCase() === slug.toLowerCase());
    const next = prev.filter((p) => p.slug.toLowerCase() !== slug.toLowerCase());
    if (next.length === prev.length) return;
    bp.pages = next;
    this.commitBlueprintSectionChange(bp, `Deleted "${target?.title || slug}" page`, 'section_reorder');
  }

  private createStarterCustomSection(
    blockId: string,
    bp: BusinessBlueprint,
    forSubPage = false
  ): { section: BlueprintCustomSection; label: string; dedupeById?: string; dedupeByLayout?: string } | null {
    const uid = Date.now().toString(36);

    if (blockId === 'cuzmify-cta') {
      return {
        label: 'Closing Call-to-Action',
        dedupeById: forSubPage ? undefined : 'closing-cta',
        section: {
          id: forSubPage ? `closing-cta-${uid}` : 'closing-cta',
          eyebrow: 'Ready When You Are',
          title: 'Reserve Your Session Today',
          subtitle: 'Have a specific date or custom request in mind? Message us directly on WhatsApp.',
          layout: 'banner_cta',
          ctaText: 'Book via WhatsApp',
          ctaHref: '#booking',
        },
      };
    }

    if (blockId === 'cuzmify-social-bar') {
      const hasAnySocial =
        (bp.profile.socialLinks?.length || 0) > 0 ||
        Boolean(bp.profile.instagramHandle || bp.profile.instagram) ||
        Boolean(bp.modules.whatsapp?.phoneNumber || bp.profile.whatsapp);
      return {
        label: 'Social Links Bar',
        dedupeByLayout: 'social_bar',
        section: {
          id: `sec-socials-${uid}`,
          eyebrow: 'Stay Connected',
          title: 'Follow Our Official Channels',
          subtitle: 'Connect with us directly for latest work, updates, and bookings.',
          layout: 'social_bar',
          items: hasAnySocial
            ? []
            : [
                { label: 'Instagram', detail: '', icon: 'instagram' },
                { label: 'TikTok', detail: '', icon: 'tiktok' },
                { label: 'WhatsApp', detail: '', icon: 'whatsapp' },
              ],
        },
      };
    }

    if (blockId === 'cuzmify-stats-strip') {
      return {
        label: 'Stats & Trust Bar',
        section: {
          id: `sec-stats-${uid}`,
          eyebrow: 'Why Clients Choose Us',
          title: 'Trusted Experience',
          layout: 'stats_strip',
          items: [
            { label: '500+', detail: 'Happy Clients Served', icon: 'users' },
            { label: '5.0 ★', detail: 'Verified Client Rating', icon: 'star' },
            { label: '24h', detail: 'Fast WhatsApp Response', icon: 'clock' },
          ],
        },
      };
    }

    if (blockId === 'cuzmify-tabs') {
      return {
        label: 'Interactive Tabs',
        section: {
          id: `sec-tabs-${uid}`,
          eyebrow: 'Before You Book',
          title: 'How It Works & Policies',
          layout: 'tabs',
          items: [
            {
              label: 'Booking Process',
              detail: 'Choose your preferred package below, pick your date, and confirm availability directly on WhatsApp.',
              icon: 'calendar',
            },
            {
              label: 'Deposits & Rescheduling',
              detail: 'A deposit locks in your date. Need to adjust timing? Message us at least 48 hours ahead to reschedule.',
              icon: 'shield-check',
            },
            {
              label: 'Location & Travel',
              detail: 'Available for both studio sessions and on-location bookings. Travel fees depend on distance.',
              icon: 'map-pin',
            },
          ],
        },
      };
    }

    if (blockId === 'cuzmify-before-after') {
      const imageVault = (bp.mediaVault || []).filter((m) => !isVideoMediaUrl(m.url) && m.mediaKind !== 'video');
      const beforeUrl = imageVault[0] ? getAssetRenderSource(imageVault[0]) || imageVault[0].url : '';
      const afterUrl = imageVault[1] ? getAssetRenderSource(imageVault[1]) || imageVault[1].url : beforeUrl;
      return {
        label: 'Before & After Slider',
        section: {
          id: `sec-compare-${uid}`,
          eyebrow: 'Real Results',
          title: 'Before & After Transformation',
          subtitle: 'Drag the slider left or right to compare.',
          layout: 'before_after',
          beforeImageUrl: beforeUrl,
          afterImageUrl: afterUrl,
          beforeLabel: 'Before',
          afterLabel: 'After',
        },
      };
    }

    if (blockId === 'cuzmify-split-feature') {
      const firstImg = (bp.mediaVault || [])[0];
      return {
        label: 'About / Story Split',
        section: {
          id: `sec-story-${uid}`,
          eyebrow: 'Our Story',
          title: `Behind ${bp.profile?.name || 'Our Studio'}`,
          subtitle: 'Crafted with intention, precision, and an obsession for timeless detail.',
          body: 'Share the story behind your brand, your creative philosophy, and what clients love most about working with you.',
          layout: 'split_feature',
          mediaSide: 'left',
          imageUrl: firstImg ? getAssetRenderSource(firstImg) || firstImg.url : '',
          items: [
            { label: 'Tailored Approach', detail: 'Every session is planned around your vision.' },
            { label: 'Consistent Quality', detail: 'Careful finishing from start to final delivery.' },
          ],
          ctaText: 'Book a Session',
          ctaHref: '#booking',
        },
      };
    }

    if (blockId === 'cuzmify-media-embed') {
      const firstMedia =
        (bp.mediaVault || []).find((m) => m.mediaKind === 'video' || isVideoMediaUrl(m.url)) ||
        (bp.mediaVault || [])[0];
      return {
        label: 'Video / Map Embed',
        section: {
          id: `sec-embed-${uid}`,
          eyebrow: 'Featured Reel & Location',
          title: 'Watch Our Showreel',
          subtitle: 'Paste any YouTube, Vimeo, or Google Maps link in Settings or showcase a Media Vault reel.',
          layout: 'media_embed',
          aspectRatio: '16:9',
          imageUrl: firstMedia ? getAssetRenderSource(firstMedia) || firstMedia.url : '',
        },
      };
    }

    if (blockId === 'cuzmify-process-steps') {
      return {
        label: 'How It Works Steps',
        section: {
          id: `sec-process-${uid}`,
          eyebrow: 'How It Works',
          title: 'From Enquiry to Final Delivery',
          subtitle: 'A calm, transparent process designed around your schedule.',
          layout: 'process_steps',
          items: [
            { label: 'Enquire', detail: 'Share your date, goals, and preferred package via WhatsApp or the booking form.' },
            { label: 'Session', detail: 'We handle prep, direction, and execution so you feel effortless from start to finish.' },
            { label: 'Deliver', detail: 'Receive your curated, finished work on schedule — ready to share and treasure.' },
          ],
        },
      };
    }

    if (blockId === 'cuzmify-ticker-strip') {
      const cat = bp.profile?.category?.trim() || 'Signature Craft';
      return {
        label: 'Specialty Ribbon',
        section: {
          id: `sec-ticker-${uid}`,
          title: 'Specialty Ribbon',
          layout: 'ticker_strip',
          items: [
            { label: cat, detail: '' },
            { label: 'Bespoke Sessions', detail: '' },
            { label: 'Direct Bookings', detail: '' },
          ],
        },
      };
    }

    if (blockId === 'cuzmify-cards') {
      const firstImg = (bp.mediaVault || []).find((m) => !isVideoMediaUrl(m.url) && m.mediaKind !== 'video');
      const imgUrl = firstImg ? getAssetRenderSource(firstImg) || firstImg.url : '';
      return {
        label: 'Feature / Team Cards',
        section: {
          id: `sec-cards-${uid}`,
          eyebrow: 'Highlights',
          title: 'Featured Highlights',
          subtitle: 'Showcase key offerings, team members, or special packages.',
          layout: 'cards',
          items: [
            {
              label: 'Signature Quality',
              detail: 'Thoughtfully crafted from start to finish with client-first care.',
              tag: 'FEATURED',
              ...(imgUrl ? { imageUrl: imgUrl } : {}),
            },
            {
              label: 'Fast Turnaround',
              detail: 'Clear timelines and reliable delivery tailored to your schedule.',
              tag: 'RELIABLE',
            },
            {
              label: 'Direct Support',
              detail: 'Message us anytime on WhatsApp for quick answers and custom quotes.',
              tag: 'DIRECT',
            },
          ],
        },
      };
    }

    if (blockId === 'cuzmify-checklist') {
      return {
        label: 'Highlights Checklist',
        section: {
          id: `sec-checklist-${uid}`,
          eyebrow: 'What’s Included',
          title: 'Why Clients Choose Us',
          subtitle: 'Every booking comes with clear expectations and zero surprises.',
          layout: 'checklist',
          items: [
            { label: 'Personalized Consultation', detail: 'We align on your exact vision before we begin.' },
            { label: 'Transparent Pricing', detail: 'Clear rates up front with direct WhatsApp confirmation.' },
            { label: 'Polished Final Delivery', detail: 'Carefully reviewed for quality before handoff.' },
          ],
        },
      };
    }

    if (blockId === 'cuzmify-hours-info') {
      const loc = [bp.profile?.city, bp.profile?.country].filter(Boolean).join(', ') || 'Available by appointment';
      return {
        label: 'Hours & Info Box',
        section: {
          id: `sec-hours-${uid}`,
          eyebrow: 'Visit & Hours',
          title: 'Opening Hours & Location',
          subtitle: 'Reach out anytime — we respond promptly during studio hours.',
          layout: 'hours_info',
          items: [
            { label: 'Monday – Friday', detail: '9:00 AM – 6:00 PM', icon: 'clock' },
            { label: 'Saturday', detail: '10:00 AM – 5:00 PM', icon: 'clock' },
            { label: 'Location', detail: loc, icon: 'map-pin' },
          ],
        },
      };
    }

    if (blockId === 'cuzmify-countdown') {
      const targetIso = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      return {
        label: 'Countdown Banner',
        section: {
          id: `sec-countdown-${uid}`,
          eyebrow: 'Limited Booking Window',
          title: 'Seasonal Offer Closing Soon',
          subtitle: 'Lock in your preferred date before slots fill up.',
          layout: 'countdown_banner',
          countdownTargetIso: targetIso,
          countdownExpiredText: 'Offer window ended',
          ctaText: 'Reserve Now',
          ctaHref: '#booking',
        },
      };
    }

    return null;
  }

  setSectionVisible(sectionKey: string, visible: boolean): void {
    const nextBp: BusinessBlueprint = JSON.parse(JSON.stringify(this.blueprintManager.getBlueprint()));
    nextBp.sectionVisibility = { ...(nextBp.sectionVisibility || {}), [sectionKey]: visible };
    if (!visible && sectionKey === 'custom') {
      nextBp.customSections = [];
    }
    this.commitBlueprintSectionChange(nextBp, `${visible ? 'Shown' : 'Hidden'} ${sectionKey} section`, 'section_reorder');
  }

  addBlock(blockId: string, pageSlug?: string | null): void {
    const BUILTIN_BLOCK_MAP: Record<string, keyof NonNullable<BusinessBlueprint['sectionVisibility']>> = {
      'cuzmify-navbar': 'navbar',
      'cuzmify-hero': 'hero',
      'cuzmify-gallery': 'portfolio',
      'cuzmify-services': 'services',
      'cuzmify-products': 'products',
      'cuzmify-booking': 'booking',
      'cuzmify-testimonials': 'testimonials',
      'cuzmify-faq': 'faq',
      'cuzmify-footer': 'footer',
    };

    // Sub-page insertion path (e.g. inserting into /about, /pricing, /policies)
    if (pageSlug && pageSlug.trim()) {
      const bp: BusinessBlueprint = JSON.parse(JSON.stringify(this.blueprintManager.getBlueprint()));
      const targetPage = (bp.pages || []).find((p) => p.slug.toLowerCase() === pageSlug.trim().toLowerCase());
      if (targetPage) {
        if (blockId === 'cuzmify-booking') {
          targetPage.includeBookingForm = true;
          this.commitBlueprintSectionChange(bp, `Added Booking Form to ${targetPage.title}`, 'block_insert');
          return;
        }
        if (blockId === 'cuzmify-navbar' || blockId === 'cuzmify-footer') {
          const sk = BUILTIN_BLOCK_MAP[blockId];
          bp.sectionVisibility = { ...(bp.sectionVisibility || {}), [sk]: true };
          if (sk === 'navbar') {
            const tplId = resolveTemplateEngineId(bp.templateId);
            const prevOv = bp.templateDesignOverrides?.[tplId] || bp.designOverrides || {};
            if (prevOv.navStyle === 'none') {
              const restoredStyle = tplId === 'noir-showcase' ? 'floating_pill' : 'classic';
              const nextOv = { ...prevOv, navStyle: restoredStyle as 'floating_pill' | 'classic' };
              bp.designOverrides = nextOv;
              bp.templateDesignOverrides = { ...(bp.templateDesignOverrides || {}), [tplId]: nextOv };
            }
          }
          this.commitBlueprintSectionChange(bp, `Shown ${sk}`, 'block_insert');
          return;
        }
        const starter = this.createStarterCustomSection(blockId, bp, true);
        if (starter) {
          const existing = targetPage.sections || [];
          const alreadyHasLayout =
            starter.dedupeByLayout && existing.some((s) => s.layout === starter.dedupeByLayout);
          if (!alreadyHasLayout) {
            targetPage.sections = [...existing, starter.section];
          }
          this.commitBlueprintSectionChange(
            bp,
            `Added ${starter.label} to ${targetPage.title}`,
            'block_insert'
          );
          return;
        }
      }
    }

    const homeStarter = this.createStarterCustomSection(blockId, this.blueprintManager.getBlueprint(), false);
    if (homeStarter) {
      const bp: BusinessBlueprint = JSON.parse(JSON.stringify(this.blueprintManager.getBlueprint()));
      bp.sectionVisibility = { ...(bp.sectionVisibility || {}), custom: true };
      const existing = bp.customSections || [];
      const skip =
        (homeStarter.dedupeById && existing.some((s) => s.id === homeStarter.dedupeById)) ||
        (homeStarter.dedupeByLayout && existing.some((s) => s.layout === homeStarter.dedupeByLayout));
      if (!skip) {
        bp.customSections = [...existing, homeStarter.section];
      }
      this.commitBlueprintSectionChange(bp, `Added ${homeStarter.label}`, 'block_insert');
      return;
    }

    const sectionKey = BUILTIN_BLOCK_MAP[blockId];
    if (sectionKey) {
      const bp: BusinessBlueprint = JSON.parse(JSON.stringify(this.blueprintManager.getBlueprint()));
      bp.sectionVisibility = { ...(bp.sectionVisibility || {}), [sectionKey]: true };

      if (sectionKey === 'navbar') {
        const tplId = resolveTemplateEngineId(bp.templateId);
        const prevOv = bp.templateDesignOverrides?.[tplId] || bp.designOverrides || {};
        if (prevOv.navStyle === 'none') {
          const restoredStyle = tplId === 'noir-showcase' ? 'floating_pill' : 'classic';
          const nextOv = { ...prevOv, navStyle: restoredStyle as 'floating_pill' | 'classic' };
          bp.designOverrides = nextOv;
          bp.templateDesignOverrides = { ...(bp.templateDesignOverrides || {}), [tplId]: nextOv };
        }
      }

      if (blockId === 'cuzmify-services' && (!bp.modules.services.items || bp.modules.services.items.length === 0)) {
        bp.modules.services = {
          ...bp.modules.services,
          enabled: true,
          items: [
            {
              id: 'srv_starter_1',
              name: 'Signature Session',
              description: 'Tailored consultation and full-service session customized to your goals.',
              price: 25000,
              priceMode: 'fixed',
              durationMinutes: 60,
              locationType: 'in_studio',
              enabled: true,
            },
          ],
        };
      }

      if (blockId === 'cuzmify-testimonials' && (!bp.testimonials || bp.testimonials.length === 0)) {
        bp.testimonials = [
          {
            id: 'test_starter_1',
            clientName: 'Amara O.',
            roleOrEvent: 'Verified Client',
            quote: 'Seamless booking from start to finish and exceptional attention to detail. Highly recommended.',
          },
          {
            id: 'test_starter_2',
            clientName: 'Tunde A.',
            roleOrEvent: 'Repeat Client',
            quote: 'Polished, reliable, and truly elevated quality. Exceeded every expectation.',
          },
        ];
      }

      if (blockId === 'cuzmify-products' && (!bp.modules.products?.items || bp.modules.products.items.length === 0)) {
        bp.modules.products = {
          enabled: true,
          currency: bp.modules.products?.currency || bp.profile.currency || 'NGN',
          items: [
            {
              id: 'prod_starter_1',
              name: 'Signature Care Kit',
              description: 'Curated essentials packaged for pickup or fast delivery.',
              price: 15000,
              inStock: true,
              enabled: true,
            },
          ],
        };
      }

      if (blockId === 'cuzmify-faq' && (!bp.faqs || bp.faqs.length === 0)) {
        bp.faqs = [
          {
            id: 'faq_starter_1',
            question: 'How far in advance should I book?',
            answer: 'We recommend booking at least 48 hours ahead to lock in your preferred date and time.',
          },
          {
            id: 'faq_starter_2',
            question: 'How do payments and confirmations work?',
            answer: 'Send your enquiry via WhatsApp and we will confirm availability and next steps immediately.',
          },
        ];
      }

      this.commitBlueprintSectionChange(bp, `Added ${sectionKey} section`, 'block_insert');
      return;
    }

    this.hasCustomCanvasBlocks = true;
    this.adapter.addBlock(blockId);
    this.recordSnapshot(`Added ${blockId}`, 'block_insert');
    this.notifyChange();
  }

  // ── AI Full-Site Transformation & Inline Copilot APIs ───────────────────
  applyAITransformation(
    plan: import('../ai/AIEngine').AITransformationPlan,
    callbacks?: { onSetTheme?: (t: import('@/core/project-schema').ThemeName) => void }
  ): void {
    if (plan.theme && callbacks?.onSetTheme) {
      callbacks.onSetTheme(plan.theme);
    }

    if (plan.heroHeadline) {
      this.adapter.updateSectionField('hero', 'headline', plan.heroHeadline);
    }
    if (plan.heroSubheadline) {
      this.adapter.updateSectionField('hero', 'subheadline', plan.heroSubheadline);
    }
    if (plan.heroCtaText) {
      this.adapter.updateSectionField('hero', 'cta', plan.heroCtaText);
    }
    this.adapter.highlightSectionGlow('hero');

    if (plan.aboutTitle) {
      this.adapter.updateSectionField('about', 'headline', plan.aboutTitle);
    }
    if (plan.aboutDescription) {
      this.adapter.updateSectionField('about', 'subheadline', plan.aboutDescription);
    }
    this.adapter.highlightSectionGlow('about');

    if (plan.servicesTitle) {
      this.adapter.updateSectionField('services', 'headline', plan.servicesTitle);
    }
    this.adapter.highlightSectionGlow('services');

    if (plan.bookingTitle) {
      this.adapter.updateSectionField('booking', 'headline', plan.bookingTitle);
    }
    if (plan.bookingCta) {
      this.adapter.updateSectionField('booking', 'cta', plan.bookingCta);
    }
    this.adapter.highlightSectionGlow('booking');

    this.recordSnapshot('AI Website Transformation', 'ai_transform', plan.theme as ThemeName);
    this.notifyChange();
  }

  updateSelectedText(newText: string): void {
    this.adapter.updateSelectedComponentText(newText);
    this.handleDebouncedChange('Updated text', 'manual_edit');
  }

  getSelectedText(): string {
    return this.adapter.getSelectedComponentText();
  }

  getSelectedRect(): { top: number; left: number; width: number; height: number } | null {
    return this.adapter.getSelectedComponentCanvasRect();
  }

  highlightSection(sectionType: string): void {
    this.adapter.highlightSectionGlow(sectionType);
  }

  // ── Preview ───────────────────────────────────────────────────────────────
  enablePreview(): void { this.adapter.enablePreview(); }
  disablePreview(): void { this.adapter.disablePreview(); }

  // ── Export ────────────────────────────────────────────────────────────────
  getHtml(): string { return this.adapter.getHtml(); }
  getCss(): string { return this.adapter.getCss(); }

  // ── Events ────────────────────────────────────────────────────────────────
  onChanged(fn: () => void): () => void {
    this.changeListeners.push(fn);
    return () => {
      this.changeListeners = this.changeListeners.filter((f) => f !== fn);
    };
  }

  onSelectionChange(fn: (type: string | null) => void): () => void {
    this.selectionListeners.push(fn);
    return () => {
      this.selectionListeners = this.selectionListeners.filter((f) => f !== fn);
    };
  }

  /** Internal: notify all change listeners */
  private notifyChange(): void {
    this.changeListeners.forEach((fn) => fn());
  }

  // ── Cleanup ───────────────────────────────────────────────────────────────
  destroy(): void {
    if (this.snapshotDebounceTimer) clearTimeout(this.snapshotDebounceTimer);
    this.adapter.destroy();
    this.changeListeners = [];
    this.selectionListeners = [];
    this.historyListeners = [];
    this.historyManager.clear();
  }
}
