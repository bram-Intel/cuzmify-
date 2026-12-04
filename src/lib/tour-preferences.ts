'use client';

const STORAGE_PREFIX = 'cuzmify_guided_tour_v1';
export const START_TOUR_EVENT = 'cuzmify:start-tour';
export const TOUR_PREF_CHANGED_EVENT = 'cuzmify:tour-pref-changed';

function buildKey(userKey?: string | null): string {
  const normalized = (userKey || 'default').trim().toLowerCase();
  return `${STORAGE_PREFIX}:${normalized}`;
}

/**
 * Returns true if the guided Studio walkthrough should auto-run on next Studio load.
 * Defaults to `true` for brand-new users who have never completed or dismissed it.
 */
export function isGuidedTourEnabled(userKey?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const specific = window.localStorage.getItem(buildKey(userKey));
    if (specific === 'enabled') return true;
    if (specific === 'completed') return false;

    const fallback = window.localStorage.getItem(buildKey('default'));
    if (fallback === 'enabled') return true;
    if (fallback === 'completed') return false;

    return true;
  } catch {
    return false;
  }
}

export function setGuidedTourEnabled(enabled: boolean, userKey?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const value = enabled ? 'enabled' : 'completed';
    window.localStorage.setItem(buildKey(userKey), value);
    window.localStorage.setItem(buildKey('default'), value);
    window.dispatchEvent(new CustomEvent(TOUR_PREF_CHANGED_EVENT, { detail: { enabled } }));
  } catch {
    // storage unavailable
  }
}

export function markGuidedTourCompleted(userKey?: string | null): void {
  setGuidedTourEnabled(false, userKey);
}

export function triggerGuidedTourNow(userKey?: string | null): void {
  if (typeof window === 'undefined') return;
  setGuidedTourEnabled(true, userKey);
  window.dispatchEvent(new CustomEvent(START_TOUR_EVENT));
}
