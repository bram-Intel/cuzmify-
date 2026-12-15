'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Phone,
  Scissors,
  ShoppingBag,
  Store,
  CreditCard,
  Plus,
  Trash2,
  CheckCircle2,
  ExternalLink,
  Clock,
  Crown,
  ShieldCheck,
  Globe,
  Save,
  Check,
  Image as ImageIcon,
  Film,
  Instagram,
  UploadCloud,
  Copy,
  RefreshCw,
  Loader2,
  Play,
  Pencil,
  Share2,
} from 'lucide-react';
import { useEditor } from '../engine/EditorContext';
import { WhatsAppIcon } from '@/components/ui/WhatsAppIcon';
import { SUPPORTED_CURRENCIES, type CurrencyCode, type ServiceItem, type ServicePriceMode, type ProductItem, type MediaVaultAsset } from '@/core/blueprint-schema';
import { NICHE_LIST, resolveNicheBlueprint } from '@/core/niche-blueprints';
import { uploadMediaFile } from '@/lib/media-upload';
import { DomainAndProPanel, getCachedDomainPlan, primeDomainPanelCache } from './DomainAndProPanel';
import { ServiceImagePicker } from './ServiceImagePicker';
import { SocialLinksPanel } from './SocialLinksPanel';
import { BrandColorPicker } from '@/components/ui/BrandColorPicker';
import { detectActivePreset } from '@/core/template-presets';
import { resolveTemplateEngineId } from '@/core/template-engines';
import { FREE_PLAN_SERVICE_LIMIT } from '@/lib/billing-constants';
import { mergeInstagramMediaIntoVault } from '@/lib/media-vault-merge';
import {
  getAssetPosterUrl,
  getAssetRenderSource,
  isVideoMediaUrl,
  resolveAssetMediaKind,
} from '@/core/media-utils';

export function StudioInfrastructureHub({
  onClose,
  initialTab = 'whatsapp',
  initialPlan,
  onPlanChange,
}: {
  onClose: () => void;
  initialTab?: 'whatsapp' | 'services' | 'products' | 'media' | 'socials' | 'profile' | 'payments';
  initialPlan?: 'free' | 'pro';
  onPlanChange?: (plan: 'free' | 'pro') => void;
}) {
  const { service, setSaveToast, handleSave, projectId, blueprint, nicheId, handleNicheSwitch } = useEditor();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const [activeTab, setActiveTab] = useState<'whatsapp' | 'services' | 'products' | 'media' | 'socials' | 'profile' | 'payments'>(initialTab);
  const [sitePlan, setSitePlan] = useState<'free' | 'pro' | undefined>(() => initialPlan ?? getCachedDomainPlan(projectId));
  const [isSyncingIg, setIsSyncingIg] = useState(false);
  const [igHandleInput, setIgHandleInput] = useState(blueprint?.profile?.instagram || '');
  const [showIgConnect, setShowIgConnect] = useState(false);

  useEffect(() => {
    if (initialPlan !== undefined) setSitePlan(initialPlan);
  }, [initialPlan]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Pre-warm domain & Pro cache when Business hub opens on another tab (avoid duplicate fetch if already on payments tab)
  useEffect(() => {
    if (!projectId || initialTab === 'payments') return;
    fetch(`/api/domains?siteId=${encodeURIComponent(projectId)}&skipDnsLookup=1`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        const resolvedPlan: 'free' | 'pro' = d.plan === 'pro' ? 'pro' : 'free';
        setSitePlan(resolvedPlan);
        onPlanChange?.(resolvedPlan);
        primeDomainPanelCache(projectId, {
          plan: resolvedPlan,
          siteId: d.siteId || projectId,
          customDomain: d.customDomain || null,
          verified: Boolean(d.verified),
          dnsRecords: Array.isArray(d.dnsRecords) ? d.dnsRecords : undefined,
          nameservers: Array.isArray(d.nameservers) ? d.nameservers : undefined,
          orders: Array.isArray(d.orders) ? d.orders : undefined,
        });
      })
      .catch(() => {});
  }, [projectId, initialTab, onPlanChange]);

  // New Service Form State (Zero invented prices)
  const [newServiceName, setNewServiceName] = useState('');
  const [newServicePrice, setNewServicePrice] = useState('');
  const [newServicePriceMode, setNewServicePriceMode] = useState<ServicePriceMode>('fixed');
  const [newServiceDuration, setNewServiceDuration] = useState('60');
  const [newServiceTag, setNewServiceTag] = useState('');
  const [newServiceDesc, setNewServiceDesc] = useState('');
  const [newServiceImageUrl, setNewServiceImageUrl] = useState('');
  const [showAddService, setShowAddService] = useState(false);

  // Edit Existing Service State
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [editServiceName, setEditServiceName] = useState('');
  const [editServiceDesc, setEditServiceDesc] = useState('');
  const [editServiceDuration, setEditServiceDuration] = useState('60');
  const [editServiceTag, setEditServiceTag] = useState('');
  const [editServicePriceMode, setEditServicePriceMode] = useState<ServicePriceMode>('fixed');
  const [editServicePrice, setEditServicePrice] = useState('');
  const [editServiceImageUrl, setEditServiceImageUrl] = useState('');

  // New Product Form State
  const [newProductName, setNewProductName] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('35');
  const [newProductCategory, setNewProductCategory] = useState('Lashes');
  const [newProductDesc, setNewProductDesc] = useState('');
  const [showAddProduct, setShowAddProduct] = useState(false);

  // 1-Tap Instagram Media -> Service Conversion State
  const [convertingAssetId, setConvertingAssetId] = useState<string | null>(null);
  const [convertMode, setConvertMode] = useState<'product' | 'service'>('service');
  const [convertTitle, setConvertTitle] = useState('');
  const [convertPrice, setConvertPrice] = useState('');
  const [convertPriceMode, setConvertPriceMode] = useState<ServicePriceMode>('fixed');

  // Media Vault State
  const [newMediaUrl, setNewMediaUrl] = useState('');
  const [newMediaName, setNewMediaName] = useState('');
  const [newMediaType, setNewMediaType] = useState<'hero' | 'gallery' | 'service' | 'product' | 'general' | 'video' | 'testimonial'>('gallery');
  const [newMediaSource, setNewMediaSource] = useState<'instagram' | 'upload' | 'unsplash' | 'template'>('upload');
  const [newMediaCaption, setNewMediaCaption] = useState('');
  const [showAddMedia, setShowAddMedia] = useState(false);
  const [mediaFilter, setMediaFilter] = useState<'all' | 'instagram' | 'upload' | 'video' | 'service'>('all');
  const [mediaUploadMode, setMediaUploadMode] = useState<'file' | 'url'>('file');
  const [uploadedFilePreview, setUploadedFilePreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const batchUploadRef = React.useRef<HTMLInputElement>(null);

  const handleBatchGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !service) return;
    setIsUploading(true);
    let addedCount = 0;
    try {
      for (const file of files.slice(0, 10)) {
        if (file.size > 25 * 1024 * 1024) continue;
        const isVideo = file.type.startsWith('video/');
        const { url: mediaUrl } = await uploadMediaFile(file, { maxDimension: 1280, quality: 0.82 });

        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        service.addMediaAsset({
          url: mediaUrl,
          thumbnailUrl: isVideo ? undefined : mediaUrl,
          name: cleanName ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1) : isVideo ? 'Uploaded Video' : 'Uploaded Photo',
          type: isVideo ? 'video' : 'gallery',
          mediaKind: isVideo ? 'video' : 'image',
          mimeType: file.type || undefined,
          source: 'upload',
        });
        addedCount++;
      }
      if (addedCount > 0) {
        service.syncCanvasWithBlueprint();
        handleSave(true);
        setSaveToast(`✓ Uploaded ${addedCount} ${addedCount === 1 ? 'asset' : 'photos'} to your portfolio`);
        setTimeout(() => setSaveToast(null), 3000);
      }
    } catch {
      alert('Some files could not be processed. Please try smaller images.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      alert('File size exceeds 25MB. Please choose a smaller file.');
      return;
    }

    setIsUploading(true);
    try {
      const isVideo = file.type.startsWith('video/');
      const { url: uploadedUrl } = await uploadMediaFile(file, { maxDimension: 1280, quality: 0.82 });

      setUploadedFilePreview(uploadedUrl);
      setNewMediaUrl(uploadedUrl);
      if (!newMediaName) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        setNewMediaName(cleanName.charAt(0).toUpperCase() + cleanName.slice(1));
      }
      if (isVideo) {
        setNewMediaType('video');
      }
      setNewMediaSource('upload');
    } catch {
      alert('Failed to process image file.');
    } finally {
      setIsUploading(false);
    }
  };

  if (!mounted || !service) return null;

  const currentBlueprint = service.getBlueprint();
  const profile = currentBlueprint.profile;
  const whatsapp = currentBlueprint.modules.whatsapp;
  const services = currentBlueprint.modules.services.items;
  const products = currentBlueprint.modules.products.items;
  const mediaVault = currentBlueprint.mediaVault || [];
  const currency = profile.currency || 'USD';
  const currencySymbol = SUPPORTED_CURRENCIES[currency]?.symbol || '$';

  const openConvertAsset = (asset: MediaVaultAsset, mode: 'product' | 'service') => {
    const rawCaption = (asset.caption || asset.name || '').replace(/#[a-zA-Z0-9_]+/g, '').trim();
    const firstLine = rawCaption.split('\n')[0]?.trim() || asset.name || 'Service Package';
    const cleanTitle = firstLine.replace(/\(Slide \d+\/\d+\)/i, '').trim().slice(0, 48) || asset.name;

    // Extract real price ONLY if present in Instagram caption; otherwise default to Custom Quote (zero invented prices!)
    let detectedPrice = '';
    let detectedMode: ServicePriceMode = 'quote';
    const priceMatch =
      (asset.caption || '').match(/(?:₦|NGN|\$|£|€)\s*(\d{1,3}(?:,\d{3})+|\d+)(k)?/i) ||
      (asset.caption || '').match(/\b(\d+)\s*k\b/i);
    if (priceMatch) {
      let num = parseFloat(priceMatch[1].replace(/,/g, ''));
      if (priceMatch[2]?.toLowerCase() === 'k' || (asset.caption || '').toLowerCase().includes(`${priceMatch[1]}k`)) {
        num *= 1000;
      }
      if (!isNaN(num) && num > 0) {
        detectedPrice = String(num);
        detectedMode = 'fixed';
      }
    }

    setConvertingAssetId(asset.id);
    setConvertMode(mode);
    setConvertTitle(cleanTitle);
    setConvertPrice(detectedPrice);
    setConvertPriceMode(detectedMode);
  };

  const handleConfirmConvert = (asset: MediaVaultAsset) => {
    if (sitePlan !== 'pro' && services.length >= FREE_PLAN_SERVICE_LIMIT) {
      setConvertingAssetId(null);
      setSaveToast(`Free plan includes up to ${FREE_PLAN_SERVICE_LIMIT} services. Upgrade to Pro for unlimited packages!`);
      setActiveTab('payments');
      setTimeout(() => setSaveToast(null), 3500);
      return;
    }
    const finalName = convertTitle.trim() || asset.name || 'Service Package';
    const numericPrice = convertPriceMode === 'quote' ? 0 : (parseFloat(convertPrice) || 0);
    const finalMode: ServicePriceMode = numericPrice <= 0 ? 'quote' : convertPriceMode;
    const displayImg = getAssetRenderSource(asset);
    const cleanDesc = (asset.caption || '').replace(/#[a-zA-Z0-9_]+/g, '').trim().slice(0, 140);

    service.addServiceItem({
      name: finalName,
      price: numericPrice,
      priceMode: finalMode,
      durationMinutes: 60,
      locationType: 'in_studio',
      description: cleanDesc,
      tag: 'POPULAR',
      imageUrl: displayImg,
      enabled: true,
    });
    setConvertingAssetId(null);
    setSaveToast(`✓ Added "${finalName}" to Services & Live Site`);
    setTimeout(() => setSaveToast(null), 3200);
    requestAnimationFrame(() => void handleSave(true));
  };

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newServiceName.trim();
    if (!trimmedName) return;
    if (sitePlan !== 'pro' && services.length >= FREE_PLAN_SERVICE_LIMIT) {
      setShowAddService(false);
      setSaveToast(`Free plan includes up to ${FREE_PLAN_SERVICE_LIMIT} services. Upgrade to Pro for unlimited packages!`);
      setActiveTab('payments');
      setTimeout(() => setSaveToast(null), 3500);
      return;
    }
    const parsedPrice = newServicePriceMode === 'quote' ? 0 : (parseFloat(newServicePrice) || 0);
    const mode: ServicePriceMode = parsedPrice <= 0 ? 'quote' : newServicePriceMode;
    service.addServiceItem({
      name: trimmedName,
      price: parsedPrice,
      priceMode: mode,
      durationMinutes: parseInt(newServiceDuration, 10) || undefined,
      locationType: 'in_studio',
      description: newServiceDesc.trim(),
      tag: newServiceTag.trim() || undefined,
      imageUrl: newServiceImageUrl.trim() || undefined,
      enabled: true,
    });
    setNewServiceName('');
    setNewServicePrice('');
    setNewServiceDesc('');
    setNewServiceImageUrl('');
    setShowAddService(false);
    setSaveToast(`✓ Added Service: ${trimmedName}`);
    setTimeout(() => setSaveToast(null), 2500);
    requestAnimationFrame(() => void handleSave(true));
  };

  const openEditService = (srv: ServiceItem) => {
    if (editingServiceId === srv.id) {
      setEditingServiceId(null);
      return;
    }
    const mode = srv.priceMode || (srv.price > 0 ? 'fixed' : 'quote');
    setEditingServiceId(srv.id);
    setEditServiceName(srv.name);
    setEditServiceDesc(srv.description || '');
    setEditServiceDuration(srv.durationMinutes ? String(srv.durationMinutes) : '60');
    setEditServiceTag(srv.tag || '');
    setEditServicePriceMode(mode);
    setEditServicePrice(srv.price > 0 ? String(srv.price) : '');
    setEditServiceImageUrl(srv.imageUrl || '');
  };

  const commitPendingServiceEdit = (id: string) => {
    const trimmedName = editServiceName.trim();
    if (!trimmedName) return;
    const parsedPrice = editServicePriceMode === 'quote' ? 0 : (parseFloat(editServicePrice) || 0);
    const mode: ServicePriceMode = parsedPrice <= 0 ? 'quote' : editServicePriceMode;
    service.updateServiceItem(id, {
      name: trimmedName,
      description: editServiceDesc.trim(),
      durationMinutes: parseInt(editServiceDuration, 10) || undefined,
      tag: editServiceTag.trim() || undefined,
      priceMode: mode,
      price: parsedPrice,
      imageUrl: editServiceImageUrl.trim() || undefined,
    });
  };

  const handleSaveEditService = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const trimmedName = editServiceName.trim();
    if (!trimmedName) return;
    commitPendingServiceEdit(id);
    setEditingServiceId(null);
    setSaveToast(`✓ Updated Service: ${trimmedName}`);
    setTimeout(() => setSaveToast(null), 2500);
    requestAnimationFrame(() => void handleSave(true));
  };

  const handleAddServiceImageToVault = (
    dataUrl: string,
    name: string,
    mediaKind: 'image' | 'video' = 'image',
    mimeType?: string
  ) => {
    service.addMediaAsset({
      url: dataUrl,
      thumbnailUrl: mediaKind === 'video' ? undefined : dataUrl,
      name,
      type: mediaKind === 'video' ? 'video' : 'service',
      mediaKind,
      mimeType,
      source: 'upload',
    });
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductName.trim()) return;
    service.addProductItem({
      name: newProductName.trim(),
      price: parseFloat(newProductPrice) || 20,
      category: newProductCategory,
      description: newProductDesc.trim() || 'Premium quality item.',
      inStock: true,
      enabled: true,
    });
    service.syncCanvasWithBlueprint();
    setNewProductName('');
    setNewProductDesc('');
    setShowAddProduct(false);
    setSaveToast(`✓ Added Product: ${newProductName}`);
    setTimeout(() => setSaveToast(null), 2500);
  };

  const handleAddMedia = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMediaUrl.trim()) return;
    const trimmedUrl = newMediaUrl.trim();
    const isVideo = newMediaType === 'video' || isVideoMediaUrl(trimmedUrl);
    service.addMediaAsset({
      url: trimmedUrl,
      name: newMediaName.trim() || 'Visual Asset',
      type: isVideo && newMediaType !== 'hero' ? 'video' : newMediaType,
      mediaKind: isVideo ? 'video' : 'image',
      source: newMediaSource,
      caption: newMediaCaption.trim(),
    });
    setNewMediaUrl('');
    setNewMediaName('');
    setNewMediaCaption('');
    setShowAddMedia(false);
    setSaveToast(`✓ Added Media: ${newMediaName || 'Asset'}`);
    setTimeout(() => setSaveToast(null), 2500);
  };

  const handleSyncInstagram = async (targetHandle?: string) => {
    const handleToSync = (targetHandle || igHandleInput || profile.instagram || '').trim().replace(/^@/, '');
    if (!handleToSync) return;
    setIsSyncingIg(true);
    try {
      const res = await fetch('/api/sites/sync-assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: projectId,
          handle: handleToSync,
        }),
      });
      const data = await res.json();
      if (data.success && data.mediaVault) {
        const mergedVault = mergeInstagramMediaIntoVault(service.getMediaVault(), data.mediaVault, 30);
        service.setMediaVault(mergedVault);
        if (data.handle) {
          service.updateProfile({ instagram: data.handle, instagramHandle: data.handle });
          setIgHandleInput(data.handle);
        }
        setShowIgConnect(false);
        setSaveToast(`✓ Synced ${data.syncedCount} Instagram posts (your uploaded photos stayed safe)`);
        setTimeout(() => setSaveToast(null), 3200);
        requestAnimationFrame(() => void handleSave(true));
      } else {
        alert(data.error || 'Failed to sync Instagram assets');
      }
    } catch (err) {
      console.error('Failed to sync Instagram assets:', err);
    } finally {
      setIsSyncingIg(false);
    }
  };

  const handleAuthorizeInstagramOAuth = async () => {
    const handle = (igHandleInput || profile.instagram || '').trim().replace(/^@/, '');
    // Persist current manual uploads & edits before leaving for Meta OAuth so callback merges cleanly
    await handleSave(true);
    const activeSiteId = service.getActiveSiteId() || projectId;
    window.location.href = `/api/auth/instagram?siteId=${encodeURIComponent(activeSiteId)}&handle=${encodeURIComponent(handle)}`;
  };

  const testWhatsAppUrl = service.generateWhatsAppLink({ type: 'booking' });

  const handleCloseAndSync = () => {
    if (editingServiceId) {
      commitPendingServiceEdit(editingServiceId);
      setEditingServiceId(null);
    }
    onClose();
    requestAnimationFrame(() => void handleSave(true));
  };

  const socialPlatformSet = new Set<string>(
    (profile.socialLinks || []).map((l) => l.platform.toLowerCase())
  );
  if (profile.instagramHandle || profile.instagram) socialPlatformSet.add('instagram');
  if (whatsapp.phoneNumber || profile.whatsapp) socialPlatformSet.add('whatsapp');
  const socialCount = socialPlatformSet.size;

  const MODULE_TABS = [
    { id: 'media' as const, shortLabel: `IG & Photos (${mediaVault.length})`, label: `Portfolio & IG (${mediaVault.length})`, desc: 'Instagram sync, uploads & 1-tap services', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'services' as const, shortLabel: `Services (${services.length})`, label: `Services & Rates (${services.length})`, desc: 'Packages, starting rates & custom quotes', icon: <Scissors className="w-4 h-4" /> },
    { id: 'whatsapp' as const, shortLabel: 'WhatsApp', label: 'WhatsApp Enquiries', desc: 'Phone routing & booking message format', icon: <Phone className="w-4 h-4" /> },
    { id: 'socials' as const, shortLabel: `Logo & Socials`, label: `Logo & Socials (${socialCount})`, desc: 'Brand logo upload & TikTok, IG, YouTube, X', icon: <Share2 className="w-4 h-4" /> },
    { id: 'profile' as const, shortLabel: 'Brand & Niche', label: 'Brand, Niche & Bio', desc: 'Business name, niche, city & currency', icon: <Store className="w-4 h-4" /> },
    { id: 'payments' as const, shortLabel: 'Domain & Pro', label: 'Custom Domain & Pro', desc: 'Connect .com / .com.ng & remove badge', icon: <Globe className="w-4 h-4" /> },
  ];

  return createPortal(
    <div
      data-cuzmify-studio-modal="true"
      className="fixed inset-0 z-[100000] bg-[#F8FAFC] flex flex-col text-slate-900 font-sans animate-in fade-in duration-200"
    >
      {/* ── Top Bar ── */}
      <header className="h-14 sm:h-16 px-3 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between shrink-0 shadow-2xs">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <button
            onClick={handleCloseAndSync}
            className="flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer shadow-2xs shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#0D5771]" />
            <span className="hidden sm:inline">Back to Studio</span>
            <span className="sm:hidden">Studio</span>
          </button>

          <div className="h-5 w-px bg-slate-200 hidden sm:block" />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 truncate max-w-[140px] sm:max-w-none font-display">
                {profile.name || 'My Studio'}
              </span>
              <span className="hidden md:flex items-center gap-1 text-[10px] font-mono text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                <ShieldCheck className="w-3 h-3" />
                Auto-Sync Active
              </span>
            </div>
            <p className="hidden sm:block text-[11px] text-slate-500">Portfolio, Services, WhatsApp &amp; Custom Domain</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={handleCloseAndSync}
            className="flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold transition-all cursor-pointer shadow-sm"
          >
            <Check className="w-4 h-4" />
            <span className="hidden sm:inline">Save &amp; Return to Studio</span>
            <span className="sm:hidden">Save &amp; View</span>
          </button>
        </div>
      </header>

      {/* ── Mobile Horizontal Pill Tab Bar (<768px) ── */}
      <div className="flex md:hidden items-center gap-2 overflow-x-auto px-3 py-2.5 bg-white border-b border-slate-200 shrink-0 no-scrollbar">
        {MODULE_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-[#0D5771] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.shortLabel}
            </button>
          );
        })}
      </div>

      {/* ── Main Workspace ── */}
      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden md:block w-64 bg-white border-r border-slate-200 p-4 space-y-1 shrink-0 overflow-y-auto">
          <div className="px-3 py-2">
            <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-widest">
              Business Modules
            </span>
          </div>

          {MODULE_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer flex items-start gap-3 ${
                  isActive
                    ? 'bg-[#0D5771] text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className={`p-1.5 rounded-lg shrink-0 ${isActive ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {tab.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{tab.label}</p>
                  <p className={`text-[10px] truncate ${isActive ? 'text-white/80' : 'text-slate-400'}`}>{tab.desc}</p>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-8 max-w-5xl pb-24">
          {/* ── 1. WHATSAPP TAB ── */}
          {activeTab === 'whatsapp' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-emerald-50/90 border border-emerald-200/90">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-sm">
                    <WhatsAppIcon className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-emerald-950 font-display leading-snug">
                      WhatsApp Booking &amp; Order Link
                    </h3>
                    <p className="text-xs text-emerald-800 max-w-2xl leading-relaxed">
                      Changing your phone number or message templates here updates every booking button across your website automatically.
                    </p>
                  </div>
                </div>

                <a
                  href={testWhatsAppUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition-all shadow-sm shrink-0"
                >
                  <WhatsAppIcon className="w-4 h-4 shrink-0" />
                  <span>Test WhatsApp Link</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800 font-mono uppercase tracking-wider">
                    WhatsApp Phone Number (International)
                  </label>
                  <input
                    type="text"
                    value={whatsapp.phoneNumber}
                    onChange={(e) => service.updateWhatsAppConfig({ phoneNumber: e.target.value })}
                    placeholder="e.g. 18005554526 or 2348012345678"
                    className="w-full px-3.5 py-2.5 text-xs font-mono font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                  />
                  <p className="text-[11px] text-slate-400">Include country code without &apos;+&apos; or spaces.</p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800 font-mono uppercase tracking-wider">
                    Floating Widget Setting
                  </label>
                  <div className="pt-2">
                    <label className="flex items-center gap-3 text-xs font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={whatsapp.floatingWidgetEnabled}
                        onChange={(e) => service.updateWhatsAppConfig({ floatingWidgetEnabled: e.target.checked })}
                        className="w-4 h-4 rounded text-[#0D5771] accent-[#0D5771]"
                      />
                      <span>Enable Floating WhatsApp Chat Widget on Live Site</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="space-y-1">
                  <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-900">
                    Automated Booking Message Template
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Available variables: <span className="font-mono text-[#0D5771] font-bold">{'{businessName}'}</span>,{' '}
                    <span className="font-mono text-[#0D5771] font-bold">{'{serviceName}'}</span>,{' '}
                    <span className="font-mono text-[#0D5771] font-bold">{'{price}'}</span>
                  </p>
                </div>
                <textarea
                  rows={3}
                  value={whatsapp.defaultBookingTemplate}
                  onChange={(e) => service.updateWhatsAppConfig({ defaultBookingTemplate: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] font-sans"
                />
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="space-y-1">
                  <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-900">
                    Product Order Message Template
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Available variables: <span className="font-mono text-[#0D5771] font-bold">{'{businessName}'}</span>,{' '}
                    <span className="font-mono text-[#0D5771] font-bold">{'{productName}'}</span>,{' '}
                    <span className="font-mono text-[#0D5771] font-bold">{'{price}'}</span>
                  </p>
                </div>
                <textarea
                  rows={2}
                  value={whatsapp.defaultProductOrderTemplate}
                  onChange={(e) => service.updateWhatsAppConfig({ defaultProductOrderTemplate: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] font-sans"
                />
              </div>
            </div>
          )}

          {/* ── 2. SERVICES TAB ── */}
          {activeTab === 'services' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
                    <h2 className="text-base font-extrabold text-slate-900 font-display">Services &amp; Pricing Catalog</h2>
                    {sitePlan !== 'pro' && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap shrink-0">
                        {services.length}/{FREE_PLAN_SERVICE_LIMIT} Free
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 font-mono">Manage packages, starting rates, and custom quote services</p>
                </div>
                {sitePlan !== 'pro' && services.length >= FREE_PLAN_SERVICE_LIMIT ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('payments')}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold transition-all cursor-pointer shadow-sm"
                  >
                    <Crown className="w-4 h-4" />
                    <span>Upgrade to Pro for Unlimited Services</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setShowAddService(!showAddService)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D5771] text-white text-xs font-bold hover:bg-[#083D50] transition-all cursor-pointer shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Service</span>
                  </button>
                )}
              </div>

              {/* Add Service Form */}
              {showAddService && (
                <form onSubmit={handleAddService} className="p-6 rounded-2xl bg-white border border-[#0D5771]/30 shadow-md space-y-4 animate-in fade-in">
                  <h3 className="text-xs font-bold font-mono text-[#0D5771] uppercase tracking-wider">Create New Service</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Service Name</label>
                      <input
                        type="text"
                        required
                        value={newServiceName}
                        onChange={(e) => setNewServiceName(e.target.value)}
                        placeholder="e.g. Royal Bridal Suite"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Pricing Type</label>
                      <select
                        value={newServicePriceMode}
                        onChange={(e) => setNewServicePriceMode(e.target.value as ServicePriceMode)}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      >
                        <option value="fixed">Fixed Price ({currencySymbol})</option>
                        <option value="starting_at">Starting From ({currencySymbol})</option>
                        <option value="quote">Request Custom Quote</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">
                        {newServicePriceMode === 'quote' ? 'Price (Custom Quote)' : `Amount (${currencySymbol})`}
                      </label>
                      <input
                        type="number"
                        disabled={newServicePriceMode === 'quote'}
                        required={newServicePriceMode !== 'quote'}
                        value={newServicePriceMode === 'quote' ? '' : newServicePrice}
                        onChange={(e) => setNewServicePrice(e.target.value)}
                        placeholder={newServicePriceMode === 'quote' ? 'Client requests quote' : 'Enter your real rate'}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Badge Tag (Optional)</label>
                      <select
                        value={newServiceTag}
                        onChange={(e) => setNewServiceTag(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      >
                        <option value="">None (No Badge)</option>
                        <option value="POPULAR">POPULAR</option>
                        <option value="NEW">NEW</option>
                        <option value="SIGNATURE">SIGNATURE</option>
                        <option value="VIP">VIP</option>
                        <option value="BRIDAL">BRIDAL</option>
                        <option value="EDITORIAL">EDITORIAL</option>
                        <option value="BESTSELLER">BESTSELLER</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Description</label>
                      <input
                        type="text"
                        value={newServiceDesc}
                        onChange={(e) => setNewServiceDesc(e.target.value)}
                        placeholder="Short summary of what is included"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <ServiceImagePicker
                      value={newServiceImageUrl}
                      onChange={setNewServiceImageUrl}
                      mediaVault={mediaVault}
                      onUploadToVault={handleAddServiceImageToVault}
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddService(false);
                        setNewServiceImageUrl('');
                      }}
                      className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 text-xs font-bold bg-[#0D5771] text-white rounded-xl hover:bg-[#083D50]"
                    >
                      Save Service
                    </button>
                  </div>
                </form>
              )}

              {/* Service Cards Grid */}
              <div className="grid grid-cols-1 gap-3">
                {services.map((srv) => {
                  const isEditing = editingServiceId === srv.id;
                  return (
                  <div key={srv.id} className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 flex flex-col gap-4 shadow-2xs hover:shadow-sm transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 max-w-2xl">
                      <button
                        type="button"
                        onClick={() => openEditService(srv)}
                        title={srv.imageUrl ? 'Change service photo' : 'Add service photo'}
                        className="shrink-0 group relative cursor-pointer"
                      >
                        {srv.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={srv.imageUrl}
                            alt={srv.name}
                            className="w-14 h-14 rounded-xl object-cover border border-slate-200 group-hover:opacity-80 transition-opacity"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-xl border border-dashed border-slate-300 bg-slate-50 group-hover:border-[#0D5771] group-hover:bg-[#0D5771]/5 flex flex-col items-center justify-center text-slate-400 group-hover:text-[#0D5771] transition-all">
                            <ImageIcon className="w-4 h-4" />
                            <span className="text-[9px] font-bold mt-0.5">+ Photo</span>
                          </div>
                        )}
                      </button>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center flex-wrap gap-2">
                          <span className="text-sm font-bold text-slate-900 font-display">{srv.name}</span>
                          {srv.tag && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              {srv.tag}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{srv.description}</p>
                        <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
                          {srv.durationMinutes && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              <span>{srv.durationMinutes} mins</span>
                            </span>
                          )}
                          <span>•</span>
                          <span className="capitalize">{(srv.locationType || 'on_site').replace('_', ' ')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                      <select
                        value={srv.priceMode || (srv.price > 0 ? 'fixed' : 'quote')}
                        onChange={(e) => {
                          const mode = e.target.value as ServicePriceMode;
                          service.updateServiceItem(srv.id, { priceMode: mode, ...(mode === 'quote' ? { price: 0 } : {}) });
                          requestAnimationFrame(() => void handleSave(true));
                        }}
                        className="text-[11px] font-bold bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-slate-700"
                      >
                        <option value="fixed">Fixed</option>
                        <option value="starting_at">From</option>
                        <option value="quote">Quote</option>
                      </select>
                      {(srv.priceMode || (srv.price > 0 ? 'fixed' : 'quote')) !== 'quote' && (
                        <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                          <span className="text-xs font-mono font-bold text-slate-500">{currencySymbol}</span>
                          <input
                            type="number"
                            value={srv.price || ''}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              service.updateServiceItem(srv.id, { price: isNaN(val) ? 0 : val });
                            }}
                            onBlur={() => {
                              requestAnimationFrame(() => void handleSave(true));
                            }}
                            className="w-20 text-sm font-mono font-extrabold text-[#0D5771] bg-transparent focus:outline-none"
                            title="Tap to edit price"
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditService(srv)}
                        className={`p-2 rounded-xl transition-all cursor-pointer ${
                          isEditing
                            ? 'bg-[#0D5771] text-white'
                            : 'text-slate-500 hover:text-[#0D5771] hover:bg-slate-100'
                        }`}
                        title="Edit service & photo"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (isEditing) setEditingServiceId(null);
                          service.deleteServiceItem(srv.id);
                          requestAnimationFrame(() => void handleSave(true));
                        }}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all cursor-pointer"
                        title="Delete Service"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    </div>

                    {isEditing && (
                      <form onSubmit={(e) => handleSaveEditService(e, srv.id)} className="pt-4 border-t border-slate-100 space-y-4 animate-in fade-in">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700">Service Name</label>
                            <input
                              type="text"
                              required
                              value={editServiceName}
                              onChange={(e) => setEditServiceName(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700">Badge Tag (Optional)</label>
                            <select
                              value={editServiceTag}
                              onChange={(e) => setEditServiceTag(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                            >
                              <option value="">None (No Badge)</option>
                              <option value="POPULAR">POPULAR</option>
                              <option value="NEW">NEW</option>
                              <option value="SIGNATURE">SIGNATURE</option>
                              <option value="VIP">VIP</option>
                              <option value="BRIDAL">BRIDAL</option>
                              <option value="EDITORIAL">EDITORIAL</option>
                              <option value="BESTSELLER">BESTSELLER</option>
                              {editServiceTag &&
                                !['POPULAR', 'NEW', 'SIGNATURE', 'VIP', 'BRIDAL', 'EDITORIAL', 'BESTSELLER'].includes(
                                  editServiceTag
                                ) && <option value={editServiceTag}>{editServiceTag}</option>}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700">Duration (mins)</label>
                            <input
                              type="number"
                              value={editServiceDuration}
                              onChange={(e) => setEditServiceDuration(e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700">Pricing Type</label>
                            <select
                              value={editServicePriceMode}
                              onChange={(e) => setEditServicePriceMode(e.target.value as ServicePriceMode)}
                              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                            >
                              <option value="fixed">Fixed Price ({currencySymbol})</option>
                              <option value="starting_at">Starting From ({currencySymbol})</option>
                              <option value="quote">Request Custom Quote</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700">
                              {editServicePriceMode === 'quote' ? 'Price (Custom Quote)' : `Amount (${currencySymbol})`}
                            </label>
                            <input
                              type="number"
                              disabled={editServicePriceMode === 'quote'}
                              value={editServicePriceMode === 'quote' ? '' : editServicePrice}
                              onChange={(e) => setEditServicePrice(e.target.value)}
                              placeholder="Enter rate"
                              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] disabled:opacity-50"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700">Description</label>
                            <input
                              type="text"
                              value={editServiceDesc}
                              onChange={(e) => setEditServiceDesc(e.target.value)}
                              placeholder="What is included"
                              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                            />
                          </div>
                        </div>

                        <ServiceImagePicker
                          value={editServiceImageUrl}
                          onChange={setEditServiceImageUrl}
                          mediaVault={mediaVault}
                          onUploadToVault={handleAddServiceImageToVault}
                        />

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingServiceId(null)}
                            className="px-4 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-1.5 text-xs font-bold bg-[#0D5771] text-white rounded-xl hover:bg-[#083D50] cursor-pointer"
                          >
                            Save Changes
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
                })}
              </div>
            </div>
          )}

          {/* ── 3. PRODUCTS TAB ── */}
          {activeTab === 'products' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 font-display">Physical &amp; Digital Products</h2>
                  <p className="text-xs text-slate-500 font-mono">Manage store items, inventory, prices, and 1-tap Instagram products</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab('media')}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-pink-50 border border-pink-200 text-pink-700 text-xs font-bold hover:bg-pink-100 transition-all cursor-pointer"
                  >
                    <Instagram className="w-3.5 h-3.5" />
                    <span>Pick from IG Vault</span>
                  </button>
                  <button
                    onClick={() => setShowAddProduct(!showAddProduct)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D5771] text-white text-xs font-bold hover:bg-[#083D50] transition-all cursor-pointer shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Product</span>
                  </button>
                </div>
              </div>

              {/* Add Product Form */}
              {showAddProduct && (
                <form onSubmit={handleAddProduct} className="p-5 sm:p-6 rounded-2xl bg-white border border-[#0D5771]/30 shadow-md space-y-4 animate-in fade-in">
                  <h3 className="text-xs font-bold font-mono text-[#0D5771] uppercase tracking-wider">Create New Product</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Product Name</label>
                      <input
                        type="text"
                        required
                        value={newProductName}
                        onChange={(e) => setNewProductName(e.target.value)}
                        placeholder="e.g. Haute Silk Lashes"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Price ({currencySymbol})</label>
                      <input
                        type="number"
                        required
                        value={newProductPrice}
                        onChange={(e) => setNewProductPrice(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Category</label>
                      <input
                        type="text"
                        value={newProductCategory}
                        onChange={(e) => setNewProductCategory(e.target.value)}
                        placeholder="e.g. Lashes, Skincare, Apparel"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-700">Description</label>
                    <input
                      type="text"
                      value={newProductDesc}
                      onChange={(e) => setNewProductDesc(e.target.value)}
                      placeholder="Short product feature summary"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddProduct(false)}
                      className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 text-xs font-bold bg-[#0D5771] text-white rounded-xl hover:bg-[#083D50]"
                    >
                      Save Product
                    </button>
                  </div>
                </form>
              )}

              {/* Product Cards List */}
              <div className="grid grid-cols-1 gap-3">
                {products.map((prd) => (
                  <div key={prd.id} className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs hover:shadow-sm transition-all">
                    <div className="flex items-start gap-3.5 max-w-2xl">
                      {prd.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={prd.imageUrl}
                          alt={prd.name}
                          className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center flex-wrap gap-2">
                          <span className="text-sm font-bold text-slate-900 font-display">{prd.name}</span>
                          {prd.category && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-slate-100 text-slate-700">
                              {prd.category}
                            </span>
                          )}
                          <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-bold">
                            In Stock
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{prd.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                      <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                        <span className="text-xs font-mono font-bold text-slate-500">{currencySymbol}</span>
                        <input
                          type="number"
                          value={prd.price}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!isNaN(val)) {
                              service.updateProductItem(prd.id, { price: val });
                              service.syncCanvasWithBlueprint();
                            }
                          }}
                          className="w-20 text-sm font-mono font-extrabold text-[#0D5771] bg-transparent focus:outline-none"
                          title="Tap to edit price"
                        />
                      </div>
                      <button
                        onClick={() => {
                          service.deleteProductItem(prd.id);
                          service.syncCanvasWithBlueprint();
                        }}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all cursor-pointer"
                        title="Delete Product"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── 4. MEDIA VAULT & EXTRACTED ASSETS TAB ── */}
          {activeTab === 'media' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold text-slate-900 font-display">Portfolio &amp; Media Vault</h2>
                  <p className="text-xs text-slate-500">Sync Instagram posts or upload multiple photos straight from your phone</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={batchUploadRef}
                    type="file"
                    multiple
                    accept="image/*,video/*"
                    onChange={handleBatchGalleryUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => batchUploadRef.current?.click()}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D5771] text-white text-xs font-bold hover:bg-[#083D50] transition-all cursor-pointer shadow-sm whitespace-nowrap disabled:opacity-50"
                  >
                    {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4 shrink-0" />}
                    <span>{isUploading ? 'Optimizing…' : 'Upload Photos'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddMedia(!showAddMedia)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                  >
                    + By URL
                  </button>
                </div>
              </div>

              {/* Instagram Live Connection & Auto-Sync Card */}
              <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] flex items-center justify-center text-white shadow-md shrink-0">
                      <Instagram className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900 font-display">
                          {profile.instagram ? `Connected: @${profile.instagram.replace(/^@/, '')}` : 'Connect Instagram Media'}
                        </h3>
                        {profile.instagram && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Synced
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-sans mt-0.5">
                        {profile.instagram
                          ? 'Continuous sync of your latest high-resolution portfolio posts and media.'
                          : 'Pull live photos, reels, and portfolio visuals directly into your website.'}
                      </p>
                    </div>
                  </div>

                  {/* If connected and not editing: Show single Refresh button + Change link */}
                  {profile.instagram && !showIgConnect && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSyncInstagram()}
                        disabled={isSyncingIg}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold transition-all shadow-sm cursor-pointer disabled:opacity-50"
                      >
                        {isSyncingIg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                        <span>{isSyncingIg ? 'Syncing…' : '↻ Refresh Latest Posts'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIgHandleInput(profile.instagram || '');
                          setShowIgConnect(true);
                        }}
                        className="px-3 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                      >
                        Change
                      </button>
                    </div>
                  )}
                </div>

                {/* If not connected OR user clicked Change: Single clean form */}
                {(!profile.instagram || showIgConnect) && (
                  <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center gap-2.5">
                    <div className="relative flex-1 w-full">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">@</span>
                      <input
                        type="text"
                        placeholder="your_instagram_handle (e.g. official_bram_)"
                        value={igHandleInput}
                        onChange={(e) => setIgHandleInput(e.target.value)}
                        className="w-full pl-8 pr-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] focus:bg-white text-slate-900 font-mono"
                      />
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={handleAuthorizeInstagramOAuth}
                        className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-rose-500 hover:opacity-95 text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Instagram className="w-3.5 h-3.5" />
                        <span>Authorize &amp; Import Real Posts</span>
                      </button>
                      {showIgConnect && profile.instagram && (
                        <button
                          type="button"
                          onClick={() => setShowIgConnect(false)}
                          className="px-2.5 py-2.5 text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {mediaVault.length === 0 && !showAddMedia && (
                <div className="p-8 rounded-2xl bg-white border border-dashed border-slate-300 text-center space-y-2">
                  <ImageIcon className="w-8 h-8 text-[#0D5771]/60 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-800 font-display">No portfolio photos yet</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                    Authorize Instagram above to pull your latest client posts automatically, or tap <strong>Upload Photo</strong> to add shots from your gallery.
                  </p>
                </div>
              )}

              {/* Media Cards Grid */}
              {showAddMedia && (
                <form onSubmit={handleAddMedia} className="p-6 rounded-2xl bg-white border border-[#0D5771]/30 shadow-md space-y-4 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold font-mono text-[#0D5771] uppercase tracking-wider">Add Media Asset</h3>
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setMediaUploadMode('file')}
                        className={`px-3 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                          mediaUploadMode === 'file' ? 'bg-white text-[#0D5771] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        ⬆️ Upload File
                      </button>
                      <button
                        type="button"
                        onClick={() => setMediaUploadMode('url')}
                        className={`px-3 py-1 text-[11px] font-bold rounded-md transition-all cursor-pointer ${
                          mediaUploadMode === 'url' ? 'bg-white text-[#0D5771] shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        🔗 Web / Instagram URL
                      </button>
                    </div>
                  </div>

                  {/* Upload Dropzone */}
                  {mediaUploadMode === 'file' ? (
                    <div>
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/*,video/*"
                        className="hidden"
                      />
                      {uploadedFilePreview ? (
                        <div className="relative rounded-xl border border-slate-200 p-3 bg-slate-50 flex items-center gap-4">
                          <div className="w-20 h-16 rounded-lg bg-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                            {newMediaType === 'video' ? (
                              <Film className="w-6 h-6 text-slate-600" />
                            ) : (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={uploadedFilePreview} alt="Preview" className="w-full h-full object-cover" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-slate-800 truncate">{newMediaName || 'Uploaded File'}</p>
                            <span className="text-[10px] font-mono text-emerald-600 font-bold">✓ Ready to save to vault</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100"
                          >
                            Change File
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => fileInputRef.current?.click()}
                          className="border-2 border-dashed border-slate-300 hover:border-[#0D5771] rounded-2xl p-6 text-center cursor-pointer bg-slate-50/50 hover:bg-slate-50 transition-all flex flex-col items-center justify-center gap-2 group"
                        >
                          <div className="w-12 h-12 rounded-2xl bg-white shadow-2xs border border-slate-200 flex items-center justify-center text-[#0D5771] group-hover:scale-110 transition-transform">
                            <UploadCloud className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-800">
                              {isUploading ? 'Reading file…' : 'Click to browse or drag image/video file here'}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                              Supports JPG, PNG, WEBP, SVG, and MP4 video clips (up to 15MB)
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Image or Video URL</label>
                      <input
                        type="url"
                        required
                        value={newMediaUrl}
                        onChange={(e) => setNewMediaUrl(e.target.value)}
                        placeholder="https://... (Instagram CDN or image URL)"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] font-mono"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Asset Title / Name</label>
                      <input
                        type="text"
                        required
                        value={newMediaName}
                        onChange={(e) => setNewMediaName(e.target.value)}
                        placeholder="e.g. Bridal Glam Transformation"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Asset Category</label>
                      <select
                        value={newMediaType}
                        onChange={(e) => setNewMediaType(e.target.value as any)}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      >
                        <option value="hero">Hero Background / Banner</option>
                        <option value="gallery">Portfolio Gallery</option>
                        <option value="service">Service Showcase</option>
                        <option value="product">Product Photo</option>
                        <option value="video">Reel / Video</option>
                        <option value="testimonial">Client Review Photo</option>
                        <option value="logo">Brand Logo</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Source</label>
                      <select
                        value={newMediaSource}
                        onChange={(e) => setNewMediaSource(e.target.value as any)}
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      >
                        <option value="upload">⬆️ Direct Device Upload</option>
                        <option value="instagram">📷 Instagram Import</option>
                        <option value="unsplash">Curated Royalty-Free</option>
                        <option value="template">🎨 Starter Template</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-700">Caption / Context / Post URL</label>
                      <input
                        type="text"
                        value={newMediaCaption}
                        onChange={(e) => setNewMediaCaption(e.target.value)}
                        placeholder="e.g. Flawless bride Sarah for her Malibu wedding #bridalglam"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddMedia(false);
                        setUploadedFilePreview(null);
                      }}
                      className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 text-xs font-bold bg-[#0D5771] text-white rounded-xl hover:bg-[#083D50]"
                    >
                      Save Media to Vault
                    </button>
                  </div>
                </form>
              )}

              {/* Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {[
                  { id: 'all' as const, label: `All (${mediaVault.length})` },
                  { id: 'instagram' as const, label: `📷 Instagram (${mediaVault.filter((m) => m.source === 'instagram').length})` },
                  { id: 'upload' as const, label: `⬆️ Uploads (${mediaVault.filter((m) => m.source === 'upload').length})` },
                  { id: 'video' as const, label: `🎬 Videos (${mediaVault.filter((m) => m.type === 'video').length})` },
                  { id: 'service' as const, label: `💇 Services & Products (${mediaVault.filter((m) => m.type === 'service' || m.type === 'product').length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setMediaFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      mediaFilter === f.id
                        ? 'bg-[#0D5771] text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Media Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {mediaVault
                  .filter((m) => {
                    if (mediaFilter === 'all') return true;
                    if (mediaFilter === 'instagram') return m.source === 'instagram';
                    if (mediaFilter === 'upload') return m.source === 'upload';
                    if (mediaFilter === 'video') return resolveAssetMediaKind(m) === 'video';
                    if (mediaFilter === 'service') return m.type === 'service' || m.type === 'product';
                    return true;
                  })
                  .map((asset) => {
                    const assetKind = resolveAssetMediaKind(asset);
                    const assetSrc = getAssetRenderSource(asset);
                    const assetPoster = getAssetPosterUrl(asset);
                    return (
                    <div
                      key={asset.id}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md transition-all group flex flex-col"
                    >
                      {/* Media Preview */}
                      <div className="relative aspect-video bg-slate-100 overflow-hidden">
                        {assetKind === 'video' ? (
                          <div className="w-full h-full flex items-center justify-center bg-slate-900 text-white relative group/vid">
                            {assetPoster ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={assetPoster}
                                alt={asset.name}
                                className="w-full h-full object-cover opacity-80 group-hover/vid:opacity-60 transition-opacity"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <video
                                src={assetSrc}
                                muted
                                playsInline
                                preload="metadata"
                                className="w-full h-full object-cover opacity-85"
                              />
                            )}
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <div className="w-9 h-9 rounded-full bg-black/60 backdrop-blur-xs flex items-center justify-center shadow-md group-hover/vid:scale-110 transition-transform">
                                <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                              </div>
                            </div>
                            <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white font-mono text-[8px] font-bold tracking-wider">
                              REEL / VIDEO
                            </span>
                          </div>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={assetSrc}
                            alt={asset.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                            onError={(e) => {
                              if (asset.thumbnailUrl && (e.currentTarget as HTMLImageElement).src !== asset.thumbnailUrl) {
                                (e.currentTarget as HTMLImageElement).src = asset.thumbnailUrl;
                              }
                            }}
                          />
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-black/60 text-white backdrop-blur-xs">
                          {asset.source === 'instagram' ? 'Instagram' : asset.source === 'upload' ? 'Upload' : 'Curated'}
                        </span>
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-white/90 text-slate-800 shadow-2xs capitalize">
                          {asset.type}
                        </span>
                      </div>

                      {/* Content Info */}
                      <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                        <div className="space-y-1">
                          <h4 className="text-xs font-bold text-slate-900 truncate font-display">{asset.name}</h4>
                          {asset.caption && (
                            <p className="text-[10px] text-slate-500 line-clamp-2 leading-snug font-sans">
                              {asset.caption}
                            </p>
                          )}
                        </div>

                        {/* 1-Tap Convert to Service Package Bar */}
                        {convertingAssetId === asset.id ? (
                          <div className="p-2.5 rounded-xl bg-slate-50 border border-[#0D5771]/30 space-y-2 animate-in fade-in duration-150">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-mono font-bold text-[#0D5771] uppercase">
                                Turn into Service Package
                              </span>
                              <button
                                type="button"
                                onClick={() => setConvertingAssetId(null)}
                                className="text-[10px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                            <input
                              type="text"
                              value={convertTitle}
                              onChange={(e) => setConvertTitle(e.target.value)}
                              placeholder="Service / Package Name"
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0D5771] font-medium"
                            />
                            <div className="flex items-center gap-1.5">
                              <select
                                value={convertPriceMode}
                                onChange={(e) => setConvertPriceMode(e.target.value as ServicePriceMode)}
                                className="px-2 py-1.5 text-[11px] font-bold bg-white border border-slate-200 rounded-lg"
                              >
                                <option value="fixed">Fixed</option>
                                <option value="starting_at">From</option>
                                <option value="quote">Quote</option>
                              </select>
                              {convertPriceMode !== 'quote' && (
                                <div className="flex-1 flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1.5 min-w-0">
                                  <span className="text-xs font-mono font-bold text-slate-500">{currencySymbol}</span>
                                  <input
                                    type="number"
                                    value={convertPrice}
                                    onChange={(e) => setConvertPrice(e.target.value)}
                                    placeholder="Rate"
                                    className="w-full text-xs font-mono font-bold text-slate-900 focus:outline-none min-w-0"
                                  />
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => handleConfirmConvert(asset)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-all cursor-pointer shrink-0 shadow-xs ml-auto"
                              >
                                ✓ Add
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => openConvertAsset(asset, 'service')}
                              className="w-full py-1.5 px-2.5 rounded-lg bg-amber-50 hover:bg-amber-600 text-amber-900 hover:text-white border border-amber-200 text-[10px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                              title="Turn this post into a bookable Service / Package in 1 tap"
                            >
                              <Scissors className="w-3 h-3" />
                              <span>+ Turn Post into Service / Package</span>
                            </button>
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => {
                              service.promoteMediaToHero(asset.id);
                              handleSave(true);
                              setSaveToast(`★ "${asset.name}" is now your Hero Cover photo!`);
                              setTimeout(() => setSaveToast(null), 2800);
                            }}
                            className="flex-1 py-1.5 px-2 rounded-lg bg-[#0D5771]/10 hover:bg-[#0D5771] text-[#0D5771] hover:text-white text-[10px] font-bold transition-all cursor-pointer text-center whitespace-nowrap"
                            title="Feature this image at the top Hero section of your website"
                          >
                            ★ Set Hero
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const applied = service.applyMediaToSelected(assetSrc, asset.name);
                              if (applied) {
                                setSaveToast(`✓ Applied "${asset.name}" to selected element`);
                              } else {
                                setSaveToast('Click an image or video on the Desktop canvas first, or tap ★ Set Hero.');
                              }
                              setTimeout(() => setSaveToast(null), 2800);
                            }}
                            className="hidden lg:inline-block py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap"
                            title="Apply to the currently selected Desktop canvas element"
                          >
                            Replace Selected
                          </button>
                          {asset.instagramPostUrl && (
                            <a
                              href={asset.instagramPostUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition-all cursor-pointer"
                              title="View on Instagram"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(asset.url);
                              setSaveToast('✓ Copied URL to clipboard');
                              setTimeout(() => setSaveToast(null), 2000);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 transition-all cursor-pointer"
                            title="Copy URL"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => service.deleteMediaAsset(asset.id)}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-red-50 hover:text-red-600 text-slate-400 transition-all cursor-pointer"
                            title="Delete Asset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* ── 4b. SOCIAL LINKS TAB ── */}
          {activeTab === 'socials' && <SocialLinksPanel />}

          {/* ── 5. PROFILE TAB ── */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 font-display">Business Profile &amp; Currency</h2>
                <p className="text-xs text-slate-500 font-mono">Central identity, contact channels &amp; localization settings</p>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-800 font-mono uppercase tracking-wider">Business Name</label>
                    <input
                      type="text"
                      value={profile.name}
                      onChange={(e) => service.updateProfile({ name: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-800 font-mono uppercase tracking-wider">Primary Currency</label>
                    <select
                      value={currency}
                      onChange={(e) => service.updateProfile({ currency: e.target.value as CurrencyCode })}
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] font-mono"
                    >
                      {Object.values(SUPPORTED_CURRENCIES).map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-800 font-mono uppercase tracking-wider">Service Vendor Niche</label>
                    <select
                      value={resolveNicheBlueprint(nicheId || profile.nicheId || profile.category).id}
                      onChange={(e) => handleNicheSwitch(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771] font-semibold"
                    >
                      {NICHE_LIST.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-800 font-mono uppercase tracking-wider">Hero Headline / Tagline</label>
                    <input
                      type="text"
                      value={profile.tagline}
                      placeholder="e.g. Bespoke Bridal Glam & Editorial Styling"
                      onChange={(e) => service.updateProfile({ tagline: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800 font-mono uppercase tracking-wider">Short Bio / Subheadline</label>
                  <textarea
                    rows={2}
                    value={profile.bio || ''}
                    placeholder="A short introduction about your work, location, and how clients can book you."
                    onChange={(e) => service.updateProfile({ bio: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-800 font-mono uppercase tracking-wider">Email Address</label>
                    <input
                      type="email"
                      value={profile.email}
                      onChange={(e) => service.updateProfile({ email: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-800 font-mono uppercase tracking-wider">City / Location</label>
                    <input
                      type="text"
                      value={profile.city}
                      onChange={(e) => service.updateProfile({ city: e.target.value })}
                      className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#0D5771]"
                    />
                  </div>
                </div>

                {/* Brand Signature Accent Color */}
                <div className="pt-4 border-t border-slate-100">
                  <BrandColorPicker
                    value={profile.brandColor || ''}
                    label="Brand Signature Color (Optional)"
                    helperText="Applies your brand accent across buttons & highlights, and carries over whenever you toggle 'Keep my brand color' in the Template Gallery."
                    onChange={(nextHex) => {
                      const clean = /^#[0-9a-f]{6}$/i.test(nextHex) ? nextHex.toUpperCase() : '';
                      const draft = JSON.parse(JSON.stringify(service.getBlueprint()));
                      draft.profile = { ...draft.profile, brandColor: clean || undefined };
                      const activeTpl = resolveTemplateEngineId(draft.templateId);
                      const fallbackAccent = detectActivePreset(draft).overrides.accentColor;
                      const prevScoped = draft.templateDesignOverrides?.[activeTpl] || draft.designOverrides || {};
                      const nextOv = {
                        ...prevScoped,
                        accentColor: clean || fallbackAccent,
                      };
                      draft.designOverrides = nextOv;
                      draft.templateDesignOverrides = {
                        ...(draft.templateDesignOverrides || {}),
                        [activeTpl]: nextOv,
                      };
                      service.applyExternalBlueprint(draft, projectId);
                      void handleSave(true);
                      setSaveToast(
                        clean
                          ? `✓ Brand color set to ${clean}`
                          : '✓ Reset accent color to template default'
                      );
                      setTimeout(() => setSaveToast(null), 2200);
                    }}
                  />
                </div>

                {/* Quick shortcut to Logo & Social Links module */}
                <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Brand Logo &amp; Social Links ({profile.logoUrl ? 'Logo set · ' : ''}{socialCount} connected)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Upload your brand logo and add TikTok, YouTube, X, Facebook &amp; more for navbar, footer &amp; AI.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('socials')}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-all"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Manage Logo &amp; Socials</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── 5. CUSTOM DOMAIN & PRO TAB ── */}
          {activeTab === 'payments' && (
            <DomainAndProPanel
              siteId={projectId}
              businessName={profile.name || 'My Studio'}
              initialPlan={sitePlan}
              onPlanChange={(nextPlan) => {
                setSitePlan(nextPlan);
                onPlanChange?.(nextPlan);
              }}
              onToast={(msg) => {
                setSaveToast(msg);
                setTimeout(() => setSaveToast(null), 3000);
              }}
            />
          )}
        </main>
      </div>
    </div>,
    document.body
  );
}
