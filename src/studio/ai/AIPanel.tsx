'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ArrowUp,
  RotateCcw,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Trash2,
  Target,
  X,
  Copy,
  Wrench,
  Code2,
  Eye,
  PenLine,
  Palette,
  Briefcase,
  LayoutTemplate,
  BookmarkPlus,
} from 'lucide-react';
import { CuzmifyAiIcon } from '@/components/ui/CuzmifyLogo';
import { useEditor } from '../engine/EditorContext';
import { useSession } from 'next-auth/react';
import type { ThemeName } from '@/core/project-schema';
import {
  saveCustomTemplateToBlueprint,
  snapshotCurrentBlueprintAsCustomTemplate,
} from '@/core/template-presets';

export interface ToolCallSummary {
  name: string;
  ok: boolean;
  summary: string;
  error?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  changesApplied?: string[];
  executionSteps?: string[];
  toolCalls?: ToolCallSummary[];
  theme?: ThemeName;
  snapshotHtml?: string;
  snapshotBlueprint?: any;
  resultHtml?: string;
  retryPrompt?: string;
  canSaveAsTemplate?: boolean;
  templateSuggestedName?: string;
  savedAsTemplate?: boolean;
  targetInfo?: {
    id?: string;
    tagName?: string;
    text?: string;
  };
}

export interface AIPanelAppliedPayload {
  summary: string;
  changesCount: number;
  published?: boolean;
  undo: () => void;
}

export interface AIPanelProps {
  /** 'desktop' fills the full sidebar height; 'mobile' renders inside the mobile bottom sheet. */
  variant?: 'desktop' | 'mobile';
  /** Called when the user clicks "View Live Site" or when auto-reveal triggers on mobile after applying edits. */
  onRequestClose?: () => void;
  /** Fired right after AI applies actual mutations to the site so mobile can show an Undo/Reply toast and reveal the canvas. */
  onChangesApplied?: (payload: AIPanelAppliedPayload) => void;
}

const QUICK_ACTIONS = [
  {
    title: 'Upgrade Copy',
    subtitle: 'Editorial headline & CTA',
    icon: PenLine,
    iconBg: 'bg-sky-50 text-[#0D5771]',
    prompt:
      'Make my hero headline, bio, and main booking button feel editorial, clear, and trustworthy on my current template',
  },
  {
    title: 'Warm Gold Look',
    subtitle: 'Accent color & pill buttons',
    icon: Palette,
    iconBg: 'bg-amber-50 text-amber-600',
    prompt:
      'Give my current template a warm gold accent (#D97706) with pill-shaped buttons without switching templates',
  },
  {
    title: 'Add VIP Package',
    subtitle: 'Quote-based service tier',
    icon: Briefcase,
    iconBg: 'bg-emerald-50 text-emerald-600',
    prompt: 'Add a VIP Signature Experience service package priced on quote',
  },
  {
    title: 'Custom Template',
    subtitle: 'Design your own layout',
    icon: LayoutTemplate,
    iconBg: 'bg-indigo-50 text-indigo-600',
    prompt: '',
    prepareCustomTemplate: true,
  },
];

const CUSTOM_TEMPLATE_STARTERS = [
  {
    label: '50/50 Split • No Nav',
    prompt:
      'Build a custom template with a headerless 50/50 edge-to-edge photo split, silk wave texture, circular socials, and clean typography',
  },
  {
    label: 'Glass Profile Card',
    prompt:
      'Build a custom template as an atmospheric blurred glass profile card with circular portrait, frosted social dock, no navbar, and hide FAQ & testimonials',
  },
  {
    label: 'Bold Typo Poster',
    prompt:
      'Build a custom zero-photo kinetic typographic poster template with no navbar, dot-matrix canvas, and crisp brutalist cards',
  },
  {
    label: 'Moody Editorial Cover',
    prompt:
      'Build a custom headerless moody editorial cover template with bold left display type, inline socials, and focus on portfolio & booking',
  },
];

export function AIPanel({
  variant = 'desktop',
  onRequestClose,
  onChangesApplied,
}: AIPanelProps) {
  const {
    service,
    theme,
    businessName,
    projectId,
    setSaveToast,
    handleThemeChange,
    targetElement,
    setTargetElement,
  } = useEditor();

  const { data: session } = useSession();
  const userId = session?.user?.id || session?.user?.email || 'guest';
  const storageKey = `cuzmify_chat_${userId}_${projectId}`;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [isBuilding, setIsBuilding] = useState(false);
  const [buildPhase, setBuildPhase] = useState<string>('Reading your website…');
  const [expandedDetails, setExpandedDetails] = useState<Record<string, boolean>>({});
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [mcpTokenData, setMcpTokenData] = useState<{
    endpoint: string;
    token: string;
    mcpConfigExample?: any;
  } | null>(null);
  const [mcpLoading, setMcpLoading] = useState(false);
  const [mcpCopied, setMcpCopied] = useState<string | null>(null);
  const [justAppliedBanner, setJustAppliedBanner] = useState<string | null>(null);
  const [customTemplateMode, setCustomTemplateMode] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const phaseTimersRef = useRef<number[]>([]);

  const isMobileVariant = variant === 'mobile';

  // Auto-focus textarea when an element is targeted
  useEffect(() => {
    if (targetElement) {
      window.setTimeout(() => {
        textareaRef.current?.focus();
      }, 60);
    }
  }, [targetElement]);

  // Cleanup phase timers on unmount
  useEffect(() => {
    return () => {
      phaseTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // ── 1. Load Chat History ──────────────────────────────────────────────────
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Filter out the legacy static welcome bubble so the clean starter state shows when empty
          const cleaned = parsed.filter((m: ChatMessage) => m?.id !== 'welcome-msg');
          setMessages(cleaned);
          return;
        }
      }
      setMessages([]);
    } catch {
      setMessages([]);
    }
  }, [storageKey]);

  // ── 2. Persist Messages on Update ─────────────────────────────────────────
  const saveMessages = useCallback(
    (newMessages: ChatMessage[]) => {
      setMessages(newMessages);
      try {
        localStorage.setItem(storageKey, JSON.stringify(newMessages));
      } catch {
        // ignore
      }
    },
    [storageKey]
  );

  useEffect(() => {
    if (messages.length > 0 || isBuilding) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, isBuilding]);

  // ── 3. Clear Chat History ─────────────────────────────────────────────────
  const handleClearHistory = () => {
    if (messages.length === 0) return;
    if (confirm('Clear conversation history and undo snapshots for this site?')) {
      saveMessages([]);
      setSaveToast('Chat history cleared');
      setTimeout(() => setSaveToast(null), 2000);
    }
  };

  // ── 4. Instant Snapshot Rollback ──────────────────────────────────────────
  const handleRollback = useCallback(
    (snapshotHtml?: string, snapshotBp?: any) => {
      if (!service || (!snapshotHtml && !snapshotBp)) return;
      try {
        if (snapshotBp) {
          service.applyExternalBlueprint(snapshotBp, projectId);
        } else if (snapshotHtml) {
          service.loadHtml(snapshotHtml, 'Restored Snapshot State', 'manual_edit', theme);
        }
        service.saveToLocalStorage(projectId, theme, userId);
        service.saveToDatabase(projectId, { businessName, theme });

        setSaveToast('↺ Reverted to previous version');
        setTimeout(() => setSaveToast(null), 2800);

        const rollbackNotice: ChatMessage = {
          id: `rollback-${Date.now()}`,
          role: 'assistant',
          content: 'Reverted your website back to the version before that edit.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setMessages((prev) => {
          const next = [...prev, rollbackNotice];
          try {
            localStorage.setItem(storageKey, JSON.stringify(next));
          } catch {}
          return next;
        });
      } catch (err) {
        console.error('[AIPanel] Rollback error:', err);
      }
    },
    [service, projectId, theme, userId, businessName, setSaveToast, storageKey]
  );

  // ── 4b. Explicit 1-Tap Save Current Look as Personal Custom Template ──────
  const handleSaveReplyAsCustomTemplate = useCallback(
    (msgId: string, suggestedName?: string) => {
      if (!service) return;
      const liveBp = service.getBlueprint();
      if (!liveBp) return;
      const entry = snapshotCurrentBlueprintAsCustomTemplate(liveBp, {
        name: suggestedName || `${liveBp.profile?.name || 'My'} Custom Style`,
        vibe: 'AI Custom',
      });
      const nextBp = saveCustomTemplateToBlueprint(liveBp, entry);
      service.applyExternalBlueprint(nextBp, projectId);
      service.saveToLocalStorage(projectId, theme, userId);
      void service.saveToDatabase(projectId, { businessName, theme });

      setMessages((prev) => {
        const next = prev.map((m) => (m.id === msgId ? { ...m, savedAsTemplate: true } : m));
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {}
        return next;
      });
      setSaveToast(`✓ Saved "${entry.name}" under Templates → My Custom`);
      setTimeout(() => setSaveToast(null), 3000);
    },
    [service, projectId, theme, userId, businessName, setSaveToast, storageKey]
  );

  const handleTriggerQuickAction = (qa: (typeof QUICK_ACTIONS)[number]) => {
    if ('prepareCustomTemplate' in qa && qa.prepareCustomTemplate) {
      setTargetElement(null);
      setCustomTemplateMode(true);
      setInputPrompt('');
      window.setTimeout(() => {
        textareaRef.current?.focus();
      }, 60);
      return;
    }
    setCustomTemplateMode(false);
    void handleSend(qa.prompt);
  };

  // ── 5. Send Message & Transform Canvas ────────────────────────────────────
  const handleSend = async (userPromptText: string = inputPrompt) => {
    const cleanPrompt = userPromptText.trim();
    if (!cleanPrompt || !service || isBuilding) return;

    const effectivePrompt =
      customTemplateMode && !/\b(template|layout|design|redesign|split|poster|cover|glass|profile)\b/i.test(cleanPrompt)
        ? `Build a custom composable template for my brand: ${cleanPrompt}`
        : cleanPrompt;
    const activeCustomTemplateMode = customTemplateMode;
    if (customTemplateMode) setCustomTemplateMode(false);

    // Blur mobile keyboard immediately so user sees the progress & live preview cleanly
    if (isMobileVariant) {
      textareaRef.current?.blur();
    }

    let currentHtml = '';
    try {
      currentHtml = service.getHtml();
    } catch {}

    let snapshotBlueprint: any = undefined;
    try {
      const liveBp = service.getBlueprint();
      if (liveBp) snapshotBlueprint = JSON.parse(JSON.stringify(liveBp));
    } catch {}

    const activeTarget = targetElement ? { ...targetElement } : undefined;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: cleanPrompt,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      targetInfo: activeTarget
        ? {
            id: activeTarget.id,
            tagName: activeTarget.tagName,
            text: activeTarget.text,
          }
        : undefined,
    };

    const updatedWithUser = [...messages, userMsg];
    saveMessages(updatedWithUser);
    setInputPrompt('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    setIsBuilding(true);
    setJustAppliedBanner(null);
    setBuildPhase('Reading your website…');

    phaseTimersRef.current.forEach((id) => window.clearTimeout(id));
    phaseTimersRef.current = [
      window.setTimeout(() => setBuildPhase('Designing your updates…'), 900),
      window.setTimeout(() => setBuildPhase('Applying changes live…'), 2000),
    ];

    try {
      const recentHistory = messages
        .filter((m) => m.id !== 'welcome' && typeof m.content === 'string' && m.content.trim())
        .slice(-6)
        .map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, 500),
        }));

      const requestPayload = JSON.stringify({
        siteId: projectId,
        prompt: effectivePrompt,
        targetElement: activeCustomTemplateMode ? undefined : activeTarget,
        history: recentHistory,
        theme,
        plan: (session?.user as any)?.plan === 'pro' ? 'pro' : 'free',
        blueprint: service?.getBlueprint(),
      });

      const fetchWithTimeout = async (timeoutMs: number): Promise<Response> => {
        const controller = new AbortController();
        const timerId = window.setTimeout(() => controller.abort(), timeoutMs);
        try {
          return await fetch('/api/ai/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: requestPayload,
          });
        } finally {
          window.clearTimeout(timerId);
        }
      };

      let res: Response;
      try {
        res = await fetchWithTimeout(58_000);
      } catch (networkErr: any) {
        const msg = String(networkErr?.message || '').toLowerCase();
        const isTransientNetworkDrop =
          networkErr?.name === 'TypeError' ||
          msg.includes('failed to fetch') ||
          msg.includes('load failed') ||
          msg.includes('network');
        if (!isTransientNetworkDrop) throw networkErr;
        // One silent recovery retry for momentary mobile network drops or edge cold starts
        setBuildPhase('Reconnecting to Cuzmify AI…');
        await new Promise((r) => window.setTimeout(r, 1000));
        res = await fetchWithTimeout(58_000);
      }

      const rawText = await res.text();
      let data: any = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        if (!res.ok) {
          throw new Error(`AI service returned status ${res.status}. Please retry in a moment.`);
        }
        throw new Error(rawText?.slice(0, 120) || 'Unexpected server response format');
      }

      if (!res.ok) {
        throw new Error(data.error || `AI generation failed (${res.status})`);
      }

      setBuildPhase('Saving to your studio…');

      const newTheme = data?.theme || theme;
      if (data?.theme && data.theme !== theme) {
        handleThemeChange(data.theme);
      }

      let didMutateSite = false;

      if (data?.updatedBlueprint) {
        service.applyExternalBlueprint(data.updatedBlueprint, data?.savedSiteId || projectId);
        didMutateSite = true;
      } else {
        const isStyleOnly = data?.intent === 'style-only' || !data?.updatedHtml;
        if (!isStyleOnly) {
          if (activeTarget && data?.updatedElementHtml) {
            const replaced = service.replaceSelectedComponent(data.updatedElementHtml);
            if (!replaced && data?.updatedHtml) {
              service.loadHtml(data.updatedHtml, `AI: ${cleanPrompt.slice(0, 40)}`, 'ai_transform', newTheme);
            }
            didMutateSite = true;
          } else if (data?.updatedHtml) {
            service.loadHtml(data.updatedHtml, `AI: ${cleanPrompt.slice(0, 40)}`, 'ai_transform', newTheme);
            didMutateSite = true;

            const pLow = cleanPrompt.toLowerCase();
            let targetSec = 'hero';
            if (pLow.includes('booking') || pLow.includes('whatsapp')) targetSec = 'booking';
            else if (pLow.includes('service') || pLow.includes('pricing') || pLow.includes('package')) targetSec = 'services';
            else if (pLow.includes('portfolio') || pLow.includes('gallery') || pLow.includes('photo')) targetSec = 'portfolio';
            else if (pLow.includes('about') || pLow.includes('story')) targetSec = 'about';
            else if (pLow.includes('testimonial') || pLow.includes('review')) targetSec = 'testimonials';

            setTimeout(() => {
              service.highlightSection(targetSec);
            }, 150);
          }
        }
      }

      if (data?.blueprintUpdates) {
        if (data.blueprintUpdates.profile) {
          service.updateProfile(data.blueprintUpdates.profile);
          didMutateSite = true;
        }
        if (Array.isArray(data.blueprintUpdates.services) && data.blueprintUpdates.services.length > 0) {
          for (const srv of data.blueprintUpdates.services) {
            if (srv.name && srv.price) {
              service.addServiceItem({
                name: srv.name,
                price: Number(srv.price) || 100,
                description: srv.description || 'Professional service.',
                locationType: 'in_studio',
                enabled: true,
              });
              didMutateSite = true;
            }
          }
        }
      }

      const appliedList: string[] = Array.isArray(data.changesApplied) ? data.changesApplied : [];
      if (appliedList.length > 0 || data?.published) {
        didMutateSite = true;
      }

      service.saveToLocalStorage(projectId, newTheme, userId);
      if (data?.savedToAccount) {
        if (!isMobileVariant) {
          setSaveToast(
            data?.published
              ? 'Published live & saved to your account'
              : 'AI changes saved to your account'
          );
          setTimeout(() => setSaveToast(null), 2600);
        }
      } else if (didMutateSite) {
        const saved = await service.saveToDatabase(projectId, { businessName, theme: newTheme });
        if (saved && !isMobileVariant) {
          setSaveToast('AI changes saved');
          setTimeout(() => setSaveToast(null), 2400);
        }
      }

      try {
        window.dispatchEvent(new CustomEvent('cuzmify:ai-transformed', { detail: { theme: newTheme } }));
      } catch {}

      const executionSteps =
        appliedList.length > 0
          ? appliedList
          : didMutateSite
            ? [
                activeTarget?.id
                  ? `Updated <${activeTarget.tagName} id="${activeTarget.id}">`
                  : 'Applied website updates',
                'Synced changes to studio & cloud storage',
              ]
            : ['Reviewed active website blueprint (no site mutations applied)'];

      const usedArchitectOrDesign =
        Boolean(data?.architectedTemplateMeta) ||
        (Array.isArray(data?.toolCalls) &&
          data.toolCalls.some(
            (tc: any) =>
              tc?.ok &&
              (tc.name === 'architect_site_layout' ||
                tc.name === 'customize_template_design' ||
                tc.name === 'switch_template_style')
          ));
      const alreadySavedCustom = Boolean(data?.architectedTemplateMeta?.savedToMyCustom);

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.aiReply || 'Your website has been updated.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        changesApplied: appliedList,
        executionSteps,
        toolCalls: Array.isArray(data.toolCalls) ? data.toolCalls : undefined,
        theme: data.theme,
        snapshotHtml: didMutateSite ? currentHtml : undefined,
        snapshotBlueprint: didMutateSite ? snapshotBlueprint : undefined,
        resultHtml: data.updatedHtml,
        canSaveAsTemplate: didMutateSite && usedArchitectOrDesign,
        templateSuggestedName: data?.architectedTemplateMeta?.name,
        savedAsTemplate: alreadySavedCustom,
        targetInfo: activeTarget
          ? {
              id: activeTarget.id,
              tagName: activeTarget.tagName,
              text: activeTarget.text,
            }
          : undefined,
      };

      saveMessages([...updatedWithUser, assistantMsg]);

      // Seamless mobile auto-reveal: if AI actually updated the site, briefly confirm then reveal the live canvas!
      if (didMutateSite) {
        if (activeTarget) {
          setTargetElement(null);
        }
        const primarySummary =
          appliedList[0] || (data?.published ? 'Website published live!' : 'Website updated by AI');
        if (isMobileVariant) {
          setJustAppliedBanner(primarySummary);
          onChangesApplied?.({
            summary: primarySummary,
            changesCount: Math.max(1, appliedList.length),
            published: Boolean(data?.published),
            undo: () => handleRollback(currentHtml, snapshotBlueprint),
          });
        }
      }
    } catch (err: any) {
      console.error('[AIPanel] Generation error:', err);
      const rawErrMsg = String(err?.message || '');
      const lowerErr = rawErrMsg.toLowerCase();
      const friendlyContent =
        err?.name === 'AbortError' || lowerErr.includes('abort') || lowerErr.includes('timeout')
          ? 'Cuzmify AI took longer than usual to respond. Tap Retry below and I’ll run your request right away.'
          : lowerErr.includes('failed to fetch') ||
              lowerErr.includes('load failed') ||
              lowerErr.includes('network')
            ? 'Connection dropped while reaching Cuzmify AI. Check your internet and tap Retry below.'
            : rawErrMsg || 'Something went wrong while updating your site. Tap Retry below.';
      const errorMsg: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: friendlyContent,
        retryPrompt: cleanPrompt,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      saveMessages([...updatedWithUser, errorMsg]);
    } finally {
      phaseTimersRef.current.forEach((id) => window.clearTimeout(id));
      phaseTimersRef.current = [];
      setIsBuilding(false);
      if (!isMobileVariant) {
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.focus();
          }
        }, 80);
      }
    }
  };

  const handleToggleMcp = async () => {
    const nextOpen = !showMcpModal;
    setShowMcpModal(nextOpen);
    if (nextOpen && !mcpTokenData && !mcpLoading) {
      setMcpLoading(true);
      try {
        const res = await fetch('/api/mcp/token');
        if (res.ok) {
          const json = await res.json();
          setMcpTokenData(json);
        }
      } catch {
        // ignore network errors
      } finally {
        setMcpLoading(false);
      }
    }
  };

  const handleCopyMcp = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setMcpCopied(label);
      setTimeout(() => setMcpCopied(null), 2000);
    } catch {}
  };

  const toggleDetails = (id: string) => {
    setExpandedDetails((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const hasConversation = messages.length > 0;

  return (
    <div
      className={`flex flex-col w-full max-w-full overflow-hidden text-slate-800 bg-white ${
        isMobileVariant
          ? 'h-full'
          : 'h-full rounded-2xl border border-slate-200/90 shadow-[0_2px_12px_rgba(15,23,42,0.04)]'
      }`}
    >
      {/* ─── Compact Branded Header ─── */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-r from-[#F8FAFC] via-white to-[#F0F9FF]/60 border-b border-slate-200/80 shrink-0 select-none">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-[#0D5771] to-[#197EA1] flex items-center justify-center text-white shadow-xs shrink-0">
            <CuzmifyAiIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-extrabold text-[#0F172A] font-display tracking-tight truncate">
                Cuzmify AI
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[9px] font-bold text-emerald-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            </div>
            <p className="text-[10px] text-slate-500 leading-none mt-0.5 truncate">
              Design, copy, packages &amp; publish
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleToggleMcp}
            className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold flex items-center gap-1 border transition-all cursor-pointer ${
              showMcpModal
                ? 'bg-[#0D5771] text-white border-[#0D5771]'
                : 'bg-white text-slate-600 border-slate-200 hover:border-[#0D5771]/50 hover:text-[#0D5771]'
            }`}
            title="Connect ChatGPT, Claude, or Cursor via Cuzmify MCP"
          >
            <Code2 className="w-3 h-3" />
            <span>MCP</span>
          </button>

          {hasConversation && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="w-7 h-7 rounded-lg hover:bg-rose-50 flex items-center justify-center text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
              title="Clear Chat"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {isMobileVariant && onRequestClose && (
            <button
              type="button"
              onClick={onRequestClose}
              aria-label="Close AI chat"
              className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors cursor-pointer ml-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ─── Optional Cuzmify MCP Server Drawer ─── */}
      {showMcpModal && (
        <div className="px-3.5 py-2.5 bg-[#071A24] text-slate-100 border-b border-slate-800 space-y-2 text-[11px] shrink-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-bold text-sky-300 flex items-center gap-1.5">
              <Wrench className="w-3 h-3" />
              External AI Connector (MCP)
            </span>
            <button
              type="button"
              onClick={() => setShowMcpModal(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
              title="Close MCP drawer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {mcpLoading ? (
            <p className="text-[10px] text-slate-400">Preparing your MCP credentials…</p>
          ) : mcpTokenData ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 bg-white/10 px-2.5 py-1.5 rounded-xl">
                <span className="truncate font-mono text-[10px] text-slate-200">
                  {mcpTokenData.endpoint}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyMcp('endpoint', mcpTokenData.endpoint)}
                  className="text-[10px] font-semibold text-sky-300 hover:text-white shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  {mcpCopied === 'endpoint' ? 'Copied' : 'URL'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 bg-white/10 px-2.5 py-1.5 rounded-xl">
                <span className="truncate font-mono text-[10px] text-emerald-300">
                  Bearer {mcpTokenData.token.slice(0, 14)}…
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyMcp('token', mcpTokenData.token)}
                    className="text-[10px] font-semibold text-emerald-300 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    {mcpCopied === 'token' ? 'Copied' : 'Token'}
                  </button>
                  {mcpTokenData.mcpConfigExample && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyMcp('json', JSON.stringify(mcpTokenData.mcpConfigExample, null, 2))
                      }
                      className="text-[10px] font-semibold text-amber-300 hover:text-white cursor-pointer"
                    >
                      {mcpCopied === 'json' ? 'Copied JSON' : 'JSON'}
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[10px] text-slate-400 leading-snug">
                Connect your site inside ChatGPT, Claude, or Cursor with OAuth or Bearer token.
              </p>
            </div>
          ) : (
            <p className="text-[10px] text-amber-300">Sign in to generate your MCP credentials.</p>
          )}
        </div>
      )}

      {/* ─── Auto-Reveal Confirmation Strip (Mobile) ─── */}
      {isMobileVariant && justAppliedBanner && (
        <div className="px-3.5 py-2 bg-emerald-50 border-b border-emerald-200/80 flex items-center justify-between gap-2 shrink-0 animate-in fade-in duration-150">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="text-xs font-bold text-emerald-900 truncate">
              Changes applied live!
            </span>
          </div>
          {onRequestClose && (
            <button
              type="button"
              onClick={onRequestClose}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold shrink-0 cursor-pointer"
            >
              View Site
            </button>
          )}
        </div>
      )}

      {/* ─── Messages Feed (Full-Height Flex on Desktop & Sheet-Height on Mobile) ─── */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3.5 py-3.5 space-y-3.5 bg-[#FAFBFD]">
        {!hasConversation && !isBuilding ? (
          <div className="h-full flex flex-col justify-between gap-4 py-1">
            <div className="space-y-2.5 text-center px-2 pt-2">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0D5771] to-[#2176AE] text-white mx-auto flex items-center justify-center shadow-md shadow-[#0D5771]/20">
                <CuzmifyAiIcon className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#0F172A] font-display">
                  What would you like to change?
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Type in plain English — I can rewrite copy, adjust colors, add services, or publish your site live.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {QUICK_ACTIONS.map((qa) => {
                const Icon = qa.icon;
                return (
                  <button
                    key={qa.title}
                    type="button"
                    onClick={() => handleTriggerQuickAction(qa)}
                    disabled={isBuilding}
                    className="group p-2.5 rounded-2xl bg-white hover:bg-[#F0F9FF]/70 border border-slate-200/90 hover:border-[#0D5771]/40 text-left transition-all cursor-pointer shadow-2xs active:scale-[0.98] space-y-1.5"
                  >
                    <div
                      className={`w-7 h-7 rounded-xl ${qa.iconBg} flex items-center justify-center`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-[#0F172A] group-hover:text-[#0D5771] leading-tight">
                        {qa.title}
                      </p>
                      <p className="text-[10px] text-slate-500 leading-tight mt-0.5 truncate">
                        {qa.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {messages.map((m) => {
              const isUser = m.role === 'user';
              const hasChanges = !isUser && Array.isArray(m.changesApplied) && m.changesApplied.length > 0;
              const hasDetails =
                !isUser &&
                ((Array.isArray(m.toolCalls) && m.toolCalls.length > 0) ||
                  (Array.isArray(m.executionSteps) && m.executionSteps.length > 0));
              const canRollback = !isUser && Boolean(m.snapshotHtml || m.snapshotBlueprint);

              return (
                <div
                  key={m.id}
                  className={`flex flex-col gap-1 ${
                    isUser ? 'items-end' : 'items-start'
                  } animate-in fade-in duration-200`}
                >
                  {/* Bubble */}
                  <div
                    className={`rounded-2xl text-[13px] leading-relaxed max-w-[92%] transition-all ${
                      isUser
                        ? 'px-3.5 py-2.5 bg-gradient-to-br from-[#0D5771] to-[#0A465C] text-white rounded-br-sm shadow-sm font-medium'
                        : 'px-3.5 py-3 bg-white border border-slate-200/90 text-slate-800 rounded-bl-sm shadow-[0_2px_8px_rgba(15,23,42,0.04)] space-y-2.5'
                    }`}
                  >
                    {isUser && m.targetInfo && (
                      <div className="mb-1.5 inline-flex items-center gap-1.5 text-[10px] font-mono text-sky-200 bg-white/10 px-2 py-0.5 rounded-md">
                        <Target className="w-3 h-3 text-amber-300" />
                        <span>&lt;{m.targetInfo.tagName}&gt;</span>
                      </div>
                    )}

                    <p className="whitespace-pre-wrap break-words">{m.content}</p>

                    {/* Clean Applied Changes List */}
                    {hasChanges && (
                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                        {m.changesApplied!.map((ch, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2 text-[11px] text-emerald-950 bg-emerald-50/70 px-2.5 py-1.5 rounded-xl border border-emerald-200/70"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span className="font-medium leading-snug">{ch}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Action Bar: Retry / View Site (Mobile) / Undo / Save Template / Technical Details */}
                    {(m.retryPrompt ||
                      canRollback ||
                      m.canSaveAsTemplate ||
                      hasDetails ||
                      (isMobileVariant && hasChanges && onRequestClose)) && (
                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {m.retryPrompt && (
                            <button
                              type="button"
                              disabled={isBuilding}
                              onClick={() => handleSend(m.retryPrompt)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D5771] hover:bg-[#094156] disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer active:scale-95 transition-all"
                              title="Retry this prompt"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Retry</span>
                            </button>
                          )}

                          {isMobileVariant && hasChanges && onRequestClose && (
                            <button
                              type="button"
                              onClick={onRequestClose}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0D5771] text-white text-[11px] font-bold cursor-pointer active:scale-95 transition-transform"
                            >
                              <Eye className="w-3 h-3" />
                              <span>See Result</span>
                            </button>
                          )}

                          {canRollback && (
                            <button
                              type="button"
                              onClick={() => handleRollback(m.snapshotHtml, m.snapshotBlueprint)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer transition-colors"
                              title="Undo this AI edit"
                            >
                              <RotateCcw className="w-3 h-3 text-[#0D5771]" />
                              <span>Undo</span>
                            </button>
                          )}

                          {m.canSaveAsTemplate && (
                            <button
                              type="button"
                              disabled={Boolean(m.savedAsTemplate)}
                              onClick={() =>
                                handleSaveReplyAsCustomTemplate(m.id, m.templateSuggestedName)
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                                m.savedAsTemplate
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 cursor-default'
                                  : 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-[#0D5771] cursor-pointer'
                              }`}
                              title="Save this look to Templates → My Custom"
                            >
                              {m.savedAsTemplate ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Saved</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="w-3 h-3" />
                                  <span>Save Template</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        {hasDetails && (
                          <button
                            type="button"
                            onClick={() => toggleDetails(m.id)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400 hover:text-slate-700 cursor-pointer transition-colors"
                          >
                            <span>Details</span>
                            {expandedDetails[m.id] ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Collapsible Technical Details (Tools & Steps) */}
                    {hasDetails && expandedDetails[m.id] && (
                      <div className="space-y-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 animate-in fade-in duration-150">
                        {Array.isArray(m.toolCalls) && m.toolCalls.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {m.toolCalls.map((tc, tIdx) => (
                              <span
                                key={`${tc.name}-${tIdx}`}
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-mono border ${
                                  tc.ok
                                    ? 'bg-sky-50 text-[#0D5771] border-sky-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                <Wrench className="w-2.5 h-2.5 shrink-0" />
                                <span>{tc.name}</span>
                              </span>
                            ))}
                          </div>
                        )}
                        {Array.isArray(m.executionSteps) && m.executionSteps.length > 0 && (
                          <div className="space-y-1 font-mono text-[10px] text-slate-600">
                            {m.executionSteps.map((step, sIdx) => (
                              <div key={sIdx} className="flex items-start gap-1.5">
                                <span className="text-[#0D5771] font-bold">✓</span>
                                <span>{step}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Subtle Timestamp */}
                  <span className="text-[10px] text-slate-400 px-1.5">{m.timestamp}</span>
                </div>
              );
            })}

            {/* ─── Calm, High-Craft Thinking Indicator ─── */}
            {isBuilding && (
              <div className="flex items-start animate-in fade-in duration-150">
                <div className="px-3.5 py-3 rounded-2xl rounded-bl-sm bg-white border border-[#0D5771]/25 shadow-sm space-y-2 min-w-[210px] max-w-[90%]">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0D5771]" />
                    </span>
                    <span className="text-xs font-bold text-[#0D5771]">{buildPhase}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-gradient-to-r from-[#0D5771] via-[#38BDF8] to-[#0D5771] h-full rounded-full animate-pulse w-3/4" />
                  </div>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </>
        )}
      </div>

      {/* ─── Quick Suggestion Strip (when conversation is active) ─── */}
      {hasConversation && !isBuilding && (
        <div className="px-3 pt-2 pb-1.5 border-t border-slate-100 bg-white shrink-0">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {QUICK_ACTIONS.map((qa) => (
              <button
                key={qa.title}
                type="button"
                onClick={() => handleTriggerQuickAction(qa)}
                className="px-2.5 py-1 rounded-full bg-slate-50 hover:bg-[#0D5771]/10 border border-slate-200/90 hover:border-[#0D5771]/35 text-[11px] font-semibold text-slate-600 hover:text-[#0D5771] whitespace-nowrap transition-all cursor-pointer shrink-0"
              >
                {qa.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─── Modern Composer Bar (16px on Mobile to prevent browser zoom) ─── */}
      <div className="p-3 pt-2 shrink-0 bg-white border-t border-slate-200/80">
        {customTemplateMode && !targetElement && (
          <div className="mb-2 p-2.5 rounded-xl bg-gradient-to-br from-[#071C26] to-[#0D5771] text-white space-y-2 animate-in fade-in duration-150">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <LayoutTemplate className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="text-[11px] font-bold truncate">
                  Custom Template Builder — save any result you love
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCustomTemplateMode(false)}
                className="w-5 h-5 rounded-md hover:bg-white/15 flex items-center justify-center text-sky-200 hover:text-white cursor-pointer shrink-0"
                title="Exit custom template builder"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {CUSTOM_TEMPLATE_STARTERS.map((st) => (
                <button
                  key={st.label}
                  type="button"
                  disabled={isBuilding}
                  onClick={() => void handleSend(st.prompt)}
                  className="px-2 py-1 rounded-full bg-white/12 hover:bg-white/22 border border-white/15 text-[10px] font-semibold text-sky-50 cursor-pointer transition-colors"
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {targetElement && (
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[#0D5771]/8 border border-[#0D5771]/25 text-[#0D5771] mb-2 animate-in fade-in duration-150">
            <div className="flex items-center gap-1.5 min-w-0">
              <Target className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-[11px] font-semibold truncate">
                Editing: &lt;{targetElement.tagName}&gt;
                {targetElement.text ? ` “${targetElement.text}”` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTargetElement(null)}
              className="w-5 h-5 rounded-md hover:bg-[#0D5771]/15 flex items-center justify-center text-slate-500 hover:text-[#0D5771] cursor-pointer shrink-0"
              title="Clear element target"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2 p-2 pl-3 rounded-2xl bg-slate-50 border border-slate-200/90 focus-within:border-[#0D5771] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#0D5771]/10 transition-all">
          <textarea
            ref={textareaRef}
            id="autonomous-ai-chat-input"
            name="autonomousAiChatInput"
            rows={1}
            value={inputPrompt}
            onChange={(e) => {
              setInputPrompt(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              customTemplateMode
                ? 'Describe your custom template (vibe, hero layout, headerless or nav, sections to keep/hide)…'
                : targetElement
                  ? `Describe your change for <${targetElement.tagName}>…`
                  : 'Ask AI to design a custom template, edit copy, colors, or sections…'
            }
            className="flex-1 bg-transparent text-[16px] lg:text-[13px] text-slate-800 placeholder-slate-400 outline-none font-medium resize-none min-h-[34px] max-h-[110px] py-1 leading-snug no-scrollbar"
            disabled={isBuilding}
            suppressHydrationWarning
          />
          <button
            type="button"
            onClick={() => handleSend()}
            disabled={!inputPrompt.trim() || isBuilding}
            className="w-9 h-9 rounded-xl bg-[#0D5771] hover:bg-[#083D50] disabled:opacity-30 disabled:cursor-not-allowed text-white flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-sm hover:scale-105 active:scale-95"
            title="Send message"
            aria-label="Send message to Cuzmify AI"
          >
            <ArrowUp className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </div>
    </div>
  );
}
