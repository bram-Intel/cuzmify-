'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'cuzmify_pwa_install_dismissed_at';
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;

function readCapturedPrompt(): BeforeInstallPromptEvent | null {
  if (globalDeferredPrompt) return globalDeferredPrompt;
  if (typeof window !== 'undefined') {
    const winPrompt = (window as unknown as { __cuzmifyInstallPrompt?: BeforeInstallPromptEvent | null })
      .__cuzmifyInstallPrompt;
    if (winPrompt) {
      globalDeferredPrompt = winPrompt;
      return winPrompt;
    }
  }
  return null;
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => readCapturedPrompt());
  const [isStandalone, setIsStandalone] = useState(true);
  const [isIosSafari, setIsIosSafari] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;
    const safari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    setIsIosSafari(ios && safari);

    const existing = readCapturedPrompt();
    if (existing) {
      setDeferredPrompt(existing);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      globalDeferredPrompt = e as BeforeInstallPromptEvent;
      (window as unknown as { __cuzmifyInstallPrompt?: BeforeInstallPromptEvent | null }).__cuzmifyInstallPrompt =
        globalDeferredPrompt;
      setDeferredPrompt(globalDeferredPrompt);
    };

    const onPwaReady = () => {
      const captured = readCapturedPrompt();
      if (captured) setDeferredPrompt(captured);
    };

    const onAppInstalled = () => {
      globalDeferredPrompt = null;
      (window as unknown as { __cuzmifyInstallPrompt?: BeforeInstallPromptEvent | null }).__cuzmifyInstallPrompt = null;
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('cuzmify:pwa-ready', onPwaReady);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('cuzmify:pwa-ready', onPwaReady);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<boolean> => {
    const evt = deferredPrompt || readCapturedPrompt();
    if (!evt) return false;
    await evt.prompt();
    const choice = await evt.userChoice;
    globalDeferredPrompt = null;
    if (typeof window !== 'undefined') {
      (window as unknown as { __cuzmifyInstallPrompt?: BeforeInstallPromptEvent | null }).__cuzmifyInstallPrompt = null;
    }
    setDeferredPrompt(null);
    return choice.outcome === 'accepted';
  }, [deferredPrompt]);

  return {
    isStandalone,
    isIosSafari,
    canPromptInstall: !isStandalone && Boolean(deferredPrompt),
    triggerInstall,
  };
}

/**
 * Clean, dismissible "Install Cuzmify App" card rendered on Dashboard for creators
 * not yet using the installed standalone PWA (supports Android/Desktop Chrome + iOS Safari guide).
 */
export function PwaInstallPrompt() {
  const { isStandalone, isIosSafari, canPromptInstall, triggerInstall } = usePwaInstall();
  const [dismissed, setDismissed] = useState(true);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const ts = Number(window.localStorage.getItem(DISMISS_KEY) || '0');
      const withinCooldown = ts > 0 && Date.now() - ts < COOLDOWN_MS;
      setDismissed(withinCooldown);
    } catch {
      setDismissed(false);
    }
  }, []);

  if (isStandalone || dismissed || (!canPromptInstall && !isIosSafari)) {
    return null;
  }

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
    setDismissed(true);
  };

  const handleInstall = async () => {
    setInstalling(true);
    try {
      const accepted = await triggerInstall();
      if (accepted) setDismissed(true);
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div className="bg-gradient-to-r from-[#071A24] to-[#0D5771] text-white rounded-2xl p-4 sm:p-5 border border-sky-400/20 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative">
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install banner"
        className="absolute top-3 right-3 p-1 rounded-full text-white/60 hover:text-white hover:bg-white/10 cursor-pointer sm:hidden"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-start sm:items-center gap-3 pr-6 sm:pr-0">
        <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5 text-sky-300" />
        </div>
        <div className="space-y-0.5">
          <p className="text-sm font-extrabold font-display">Install Cuzmify App</p>
          {canPromptInstall ? (
            <p className="text-xs text-slate-200 leading-relaxed">
              Add Cuzmify to your home screen for 1-tap Studio access, faster loading, and instant client booking alerts.
            </p>
          ) : (
            <p className="text-xs text-slate-200 leading-relaxed flex items-center flex-wrap gap-1">
              <span>Tap</span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/15 font-bold text-white">
                <Share className="w-3 h-3" /> Share
              </span>
              <span>then</span>
              <strong className="text-white">&ldquo;Add to Home Screen&rdquo;</strong>
              <span>for full-screen Studio &amp; iOS push alerts.</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {canPromptInstall && (
          <button
            type="button"
            disabled={installing}
            onClick={() => void handleInstall()}
            className="px-4 py-2 rounded-xl bg-white hover:bg-sky-50 text-[#071A24] text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5 text-[#0D5771]" />
            <span>{installing ? 'Installing…' : 'Install App'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          className="hidden sm:inline-flex px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white/80 hover:text-white cursor-pointer"
        >
          Later
        </button>
      </div>
    </div>
  );
}
