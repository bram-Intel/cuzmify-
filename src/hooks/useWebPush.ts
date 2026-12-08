'use client';

import { useState, useCallback, useEffect } from 'react';
import { urlBase64ToUint8Array, arrayBufferToBase64Url } from '@/lib/web-push-client';

const USER_OPTED_OUT_KEY = 'cuzmify_push_user_opted_out';

export function useWebPush() {
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  const getRegistration = useCallback(async (): Promise<ServiceWorkerRegistration | null> => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
    try {
      const existing = await navigator.serviceWorker.getRegistration('/push-sw.js');
      if (existing) return existing;
      return await navigator.serviceWorker.register('/push-sw.js', { scope: '/' });
    } catch (err) {
      console.warn('[useWebPush] Service worker registration failed:', err);
      return null;
    }
  }, []);

  /**
   * Completes PushManager subscription & persists keys to Postgres when permission is already 'granted'.
   */
  const syncGrantedSubscription = useCallback(async (): Promise<boolean> => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      Notification.permission !== 'granted' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return false;
    }

    try {
      const keyRes = await fetch('/api/push/vapid-public-key', { cache: 'no-store' });
      if (!keyRes.ok) return false;
      const keyData = (await keyRes.json()) as { publicKey?: string };
      if (!keyData.publicKey) return false;

      const reg = await getRegistration();
      if (!reg) return false;

      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.publicKey) as unknown as BufferSource,
        });
      }

      const p256dh = arrayBufferToBase64Url(sub.getKey('p256dh'));
      const auth = arrayBufferToBase64Url(sub.getKey('auth'));

      const saveRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          keys: { p256dh, auth },
          userAgent: navigator.userAgent,
        }),
      });

      if (!saveRes.ok) return false;
      setIsSubscribed(true);
      return true;
    } catch (err) {
      console.warn('[useWebPush] Sync subscription warning:', err);
      return false;
    }
  }, [getRegistration]);

  const checkSubscriptionStatus = useCallback(async () => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      setSupported(false);
      return;
    }

    setSupported(true);
    const currentPerm = Notification.permission;
    setPermission(currentPerm);

    try {
      const reg = await navigator.serviceWorker.getRegistration('/push-sw.js');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        setIsSubscribed(true);
        return;
      }

      setIsSubscribed(false);

      // If user clicked "Allow for this site" in Chrome's address bar, auto-complete registration
      const userOptedOut = window.localStorage.getItem(USER_OPTED_OUT_KEY) === 'true';
      if (currentPerm === 'granted' && !userOptedOut) {
        await syncGrantedSubscription();
      }
    } catch {
      setIsSubscribed(false);
    }
  }, [syncGrantedSubscription]);

  useEffect(() => {
    void checkSubscriptionStatus();

    // Watch live browser permission transitions (e.g. Chrome's quiet address-bar "Allow for this site")
    let permStatus: PermissionStatus | null = null;
    const handlePermChange = () => {
      if (typeof window === 'undefined' || !('Notification' in window)) return;
      const next = Notification.permission;
      setPermission(next);
      if (next === 'granted') {
        try {
          window.localStorage.removeItem(USER_OPTED_OUT_KEY);
        } catch {}
        void syncGrantedSubscription();
      } else if (next === 'denied') {
        setIsSubscribed(false);
      }
    };

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then((status) => {
          permStatus = status;
          status.addEventListener('change', handlePermChange);
        })
        .catch(() => {});
    }

    return () => {
      permStatus?.removeEventListener('change', handlePermChange);
    };
  }, [checkSubscriptionStatus, syncGrantedSubscription]);

  const subscribeToPush = useCallback(async (): Promise<boolean> => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return false;
    }

    setLoading(true);
    try {
      try {
        window.localStorage.removeItem(USER_OPTED_OUT_KEY);
      } catch {}

      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') {
        return false;
      }

      return await syncGrantedSubscription();
    } catch (err) {
      console.error('[useWebPush] Subscribe error:', err);
      return false;
    } finally {
      setLoading(false);
    }
  }, [syncGrantedSubscription]);

  const unsubscribeFromPush = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
    setLoading(true);
    try {
      try {
        window.localStorage.setItem(USER_OPTED_OUT_KEY, 'true');
      } catch {}
      const reg = await navigator.serviceWorker.getRegistration('/push-sw.js');
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        }).catch(() => {});
        await sub.unsubscribe();
      }
      setIsSubscribed(false);
      return true;
    } catch (err) {
      console.error('[useWebPush] Unsubscribe error:', err);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    supported,
    permission,
    isSubscribed,
    loading,
    subscribeToPush,
    unsubscribeFromPush,
    checkSubscriptionStatus,
  };
}
