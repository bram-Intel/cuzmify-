'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles, ArrowRight } from 'lucide-react';
import {
  isGuidedTourEnabled,
  setGuidedTourEnabled,
  TOUR_PREF_CHANGED_EVENT,
} from '@/lib/tour-preferences';

export function GuidedTourSettingsCard({ userEmail }: { userEmail?: string | null }) {
  const [enabled, setEnabled] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setEnabled(isGuidedTourEnabled(userEmail));

    const handleChange = () => setEnabled(isGuidedTourEnabled(userEmail));
    window.addEventListener(TOUR_PREF_CHANGED_EVENT, handleChange);
    return () => window.removeEventListener(TOUR_PREF_CHANGED_EVENT, handleChange);
  }, [userEmail]);

  const handleToggle = () => {
    const next = !enabled;
    setEnabled(next);
    setGuidedTourEnabled(next, userEmail);
  };

  return (
    <div className="bg-[#F7FAFC] rounded-3xl border border-[#E2E8F0] p-6 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#0D5771]/10 flex items-center justify-center text-[#0D5771]">
              <Sparkles className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-extrabold text-[#1A202C] font-display uppercase tracking-wider">
              Guided Studio Walkthrough
            </h2>
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed pt-1">
            Show the interactive step-by-step spotlight guide inside Visual Studio. Once you finish the tour it turns off automatically, and you can switch it back on here anytime.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Toggle Guided Studio Walkthrough"
          onClick={handleToggle}
          disabled={!mounted}
          className={`relative inline-flex h-7 w-12 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer ${
            enabled ? 'bg-[#0D5771]' : 'bg-slate-300'
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition duration-200 ${
              enabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
        <span className="text-[11px] font-semibold text-[#64748B]">
          Status:{' '}
          <strong className={enabled ? 'text-emerald-700' : 'text-slate-700'}>
            {mounted ? (enabled ? 'Enabled for next Studio visit' : 'Completed / Off') : 'Loading…'}
          </strong>
        </span>

        <Link
          href="/studio?tour=1"
          onClick={() => setGuidedTourEnabled(true, userEmail)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D5771] hover:bg-[#083D50] text-white text-xs font-bold transition-colors"
        >
          <span>Launch Guided Tour in Studio</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
