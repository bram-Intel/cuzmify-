'use client';

const STORAGE_PREFIX = 'cuzmify_guided_tour_v1';
export const START_TOUR_EVENT = 'cuzmify:start-tour';
export const TOUR_PREF_CHANGED_EVENT = 'cuzmify:tour-pref-changed';

function normalizeUserKey(userKey?: string | null): string {
  const normalized = (userKey || '').trim().toLowerCase();
  return normalized || 'default';
}

function buildKey(userKey?: string | null): string {
  return `${STORAGE_PREFIX}:${normalizeUserKey(userKey)}`;
}

/**
 * Returns true if the guided Studio walkthrough should auto-run on next Studio load.
 * Strictly scoped per authenticated user so a brand-new account on the same device
 * always receives the walkthrough even if a previous account already completed it.
 */
export function isGuidedTourEnabled(userKey?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const normalized = normalizeUserKey(userKey);
    const specific = window.localStorage.getItem(buildKey(normalized));
    if (specific === 'enabled') return true;
    if (specific === 'completed') return false;

    // Brand-new account (or first-time guest) -> auto-show the guided walkthrough
    return true;
  } catch {
    return false;
  }
}

export function setGuidedTourEnabled(enabled: boolean, userKey?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const normalized = normalizeUserKey(userKey);
    const value = enabled ? 'enabled' : 'completed';
    window.localStorage.setItem(buildKey(normalized), value);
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
