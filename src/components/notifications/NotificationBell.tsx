'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  Inbox,
  Crown,
  Megaphone,
  Gift,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { useWebPush } from '@/hooks/useWebPush';

interface InAppNotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  imageUrl?: string | null;
  actionUrl?: string | null;
  actionText?: string | null;
  isRead: boolean;
  createdAt: string;
}

function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<InAppNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const { supported, permission, isSubscribed, loading: pushLoading, subscribeToPush, unsubscribeFromPush } =
    useWebPush();

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.notifications)) {
        setItems(data.notifications);
      }
      if (typeof data.unreadCount === 'number') {
        setUnreadCount(data.unreadCount);
      }
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    void fetchNotifications();
    const timer = window.setInterval(() => void fetchNotifications(), 45000);
    return () => window.clearInterval(timer);
  }, [fetchNotifications]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleToggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      void fetchNotifications().finally(() => setLoading(false));
    }
  };

  const handleMarkAllRead = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ markAll: true }),
    }).catch(() => {});
  };

  const handleOpenItem = async (item: InAppNotificationItem) => {
    if (!item.isRead) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      void fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: item.id }),
      });
    }
    setOpen(false);
    if (item.actionUrl) {
      if (item.actionUrl.startsWith('http')) {
        window.open(item.actionUrl, '_blank', 'noopener,noreferrer');
      } else {
        router.push(item.actionUrl);
      }
    }
  };

  const getTypeIcon = (type: string) => {
    if (type === 'enquiry') return <Inbox className="w-3.5 h-3.5 text-emerald-600" />;
    if (type === 'billing') return <Crown className="w-3.5 h-3.5 text-amber-600" />;
    if (type === 'promo') return <Gift className="w-3.5 h-3.5 text-sky-600" />;
    return <Megaphone className="w-3.5 h-3.5 text-[#0D5771]" />;
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-label="Open notifications"
        className="relative w-9 h-9 rounded-full border border-[#E2E8F0] bg-white hover:border-[#0D5771]/35 hover:bg-[#F8FAFC] flex items-center justify-center text-[#334155] transition-all cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono font-extrabold flex items-center justify-center shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-[70px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[360px] bg-white rounded-2xl border border-[#E2E8F0] shadow-[0_18px_48px_rgba(15,23,42,0.16)] overflow-hidden z-[90] animate-in fade-in duration-150">
          {/* Header */}
          <div className="px-4 py-3 border-b border-[#F1F5F9] flex items-center justify-between gap-2 bg-[#F8FAFC]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-[#0F172A] font-display">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#0D5771]/10 text-[#0D5771] text-[10px] font-mono font-bold">
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-bold text-[#0D5771] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[340px] overflow-y-auto divide-y divide-[#F1F5F9]">
            {loading && items.length === 0 ? (
              <div className="py-10 flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-[#0D5771] animate-spin" />
              </div>
            ) : items.length === 0 ? (
              <div className="py-10 px-5 text-center space-y-1">
                <p className="text-xs font-bold text-[#1A202C]">You&apos;re all caught up</p>
                <p className="text-[11px] text-[#64748B]">
                  Client booking enquiries, Pro updates, and creator tips will appear here.
                </p>
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleOpenItem(item)}
                  className={`w-full text-left px-4 py-3 hover:bg-[#F8FAFC] transition-colors flex items-start gap-3 cursor-pointer ${
                    !item.isRead ? 'bg-[#0D5771]/[0.035]' : ''
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-[#F1F5F9] flex items-center justify-center shrink-0 mt-0.5">
                    {getTypeIcon(item.type)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-[#0F172A] leading-snug">{item.title}</p>
                      {!item.isRead && <span className="w-2 h-2 rounded-full bg-[#0D5771] shrink-0 mt-1" />}
                    </div>
                    <p className="text-[11px] text-[#475569] leading-relaxed line-clamp-2">{item.message}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] font-mono text-[#94A3B8]">{formatRelative(item.createdAt)}</span>
                      {item.actionUrl && (
                        <span className="text-[10px] font-bold text-[#0D5771] flex items-center gap-0.5">
                          {item.actionText || 'View'}
                          <ExternalLink className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Push Subscription Toggle / Browser Unblock Hint Footer */}
          {supported && (
            <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#F1F5F9]">
              {permission === 'denied' ? (
                <div className="flex items-start gap-2 text-[11px] text-[#64748B] leading-snug">
                  <BellOff className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Browser alerts are muted. Click the <strong className="text-[#0F172A]">bell / tune icon</strong> in your address bar to allow notifications.
                  </span>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#475569] flex items-center gap-1.5">
                      <BellRing className={`w-3.5 h-3.5 ${isSubscribed ? 'text-emerald-600' : 'text-[#0D5771]'}`} />
                      <span>{isSubscribed ? 'Push alerts active' : 'Browser push alerts'}</span>
                    </span>
                    <button
                      type="button"
                      disabled={pushLoading}
                      onClick={() => void (isSubscribed ? unsubscribeFromPush() : subscribeToPush())}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors disabled:opacity-50 ${
                        isSubscribed
                          ? 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                          : 'bg-[#0D5771] hover:bg-[#083D50] text-white'
                      }`}
                    >
                      {pushLoading ? 'Waiting…' : isSubscribed ? 'Turn off' : 'Enable'}
                    </button>
                  </div>
                  {pushLoading && (
                    <p className="text-[10px] text-[#64748B]">
                      Check your browser address bar if Chrome minimized the allow prompt.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
