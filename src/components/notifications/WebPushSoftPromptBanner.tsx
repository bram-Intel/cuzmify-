'use client';

import React, { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { useWebPush } from '@/hooks/useWebPush';

const SESSION_DISMISS_KEY = 'cuzmify_push_session_dismissed';
const CYCLE_START_KEY = 'cuzmify_push_cycle_start';
const CYCLE_DURATION_MS = 8 * 24 * 60 * 60 * 1000; // 1 active day + 7 quiet days
const ACTIVE_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Non-intrusive soft prompt banner modeled on Jureb's 1-day-active / 7-day-quiet cadence.
 * Prompts signed-in creators to enable browser Web Push alerts for instant booking leads & updates.
 */
export function WebPushSoftPromptBanner() {
  const { supported, permission, isSubscribed, subscribeToPush, loading } = useWebPush();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!supported || isSubscribed || permission !== 'default') {
      setVisible(false);
      return;
    }
    try {
      if (window.sessionStorage.getItem(SESSION_DISMISS_KEY) === 'true') {
        setVisible(false);
        return;
      }

      const now = Date.now();
      let cycleStart = Number(window.localStorage.getItem(CYCLE_START_KEY) || '0');
      if (!cycleStart || now - cycleStart >= CYCLE_DURATION_MS) {
        cycleStart = now;
        window.localStorage.setItem(CYCLE_START_KEY, String(cycleStart));
      }

      const inActiveWindow = now - cycleStart < ACTIVE_WINDOW_MS;
      if (inActiveWindow) {
        const timer = window.setTimeout(() => setVisible(true), 1200);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // ignore storage restrictions
    }
  }, [supported, isSubscribed, permission]);

  if (!visible) return null;

  const handleDismiss = () => {
    try {
      window.sessionStorage.setItem(SESSION_DISMISS_KEY, 'true');
    } catch {}
    setVisible(false);
  };

  const handleEnable = async () => {
    const ok = await subscribeToPush();
    if (!ok) {
      handleDismiss();
    } else {
      setVisible(false);
    }
  };

  return (
    <div className="fixed top-20 right-4 sm:right-6 z-[9990] max-w-[380px] w-[calc(100vw-2rem)] p-4 sm:p-5 rounded-2xl border border-[#0D5771]/20 bg-white/95 shadow-[0_20px_50px_-10px_rgba(13,87,113,0.22)] backdrop-blur-md space-y-3.5 animate-in fade-in slide-in-from-top-4 duration-300">
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss notification prompt"
        className="absolute top-3 right-3 p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-start gap-3 pr-5">
        <div className="w-10 h-10 rounded-xl bg-[#0D5771]/10 border border-[#0D5771]/15 flex items-center justify-center text-[#0D5771] shrink-0">
          <BellRing className="w-5 h-5" />
        </div>
        <div className="space-y-0.5">
          <p className="text-sm font-extrabold text-[#0F172A] font-display">Never miss a client booking</p>
          <p className="text-xs text-[#475569] leading-relaxed">
            Turn on instant alerts to get notified the second someone enquires on your Cuzmify site.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={handleDismiss}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={() => void handleEnable()}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
        >
          {loading ? 'Enabling…' : 'Enable Alerts'}
        </button>
      </div>
    </div>
  );
}
