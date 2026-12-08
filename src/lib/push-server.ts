import * as webpush from 'web-push';
import { prisma } from '@/lib/prisma';

function getVapidConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:hello@cuzmify.com').trim();
  return { publicKey, privateKey, subject };
}

export function getPublicVapidKey(): string {
  return getVapidConfig().publicKey;
}

export function isWebPushConfigured(): boolean {
  const { publicKey, privateKey } = getVapidConfig();
  return Boolean(publicKey && privateKey);
}

export interface PushNotificationPayload {
  title: string;
  message: string;
  actionUrl?: string | null;
  imageUrl?: string | null;
  tag?: string;
}

/**
 * Dispatches real VAPID Web Push notifications to all registered browser devices
 * for the given user IDs. Automatically prunes expired (404/410) push endpoints.
 */
export async function sendWebPushToUsers(
  userIds: string[],
  payload: PushNotificationPayload
): Promise<{ sent: number; failed: number }> {
  const { publicKey, privateKey, subject } = getVapidConfig();
  if (!publicKey || !privateKey || userIds.length === 0) {
    return { sent: 0, failed: 0 };
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: { in: userIds } },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
  });

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0 };
  }

  const body = JSON.stringify({
    title: payload.title,
    message: payload.message,
    actionUrl: payload.actionUrl || '/dashboard',
    imageUrl: payload.imageUrl || undefined,
    tag: payload.tag || 'cuzmify-alert',
  });

  let sent = 0;
  let failed = 0;
  const staleIds: string[] = [];

  await Promise.all(
    subscriptions.map(async (sub: { id: string; endpoint: string; p256dh: string; auth: string }) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body,
          { TTL: 60 * 60 * 12 }
        );
        sent++;
      } catch (err: any) {
        failed++;
        const statusCode = err?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        }
      }
    })
  );

  if (staleIds.length > 0) {
    await prisma.pushSubscription
      .deleteMany({ where: { id: { in: staleIds } } })
      .catch(() => {});
  }

  return { sent, failed };
}

/**
 * Convenience helper to simultaneously record an In-App notification AND send a Web Push
 * alert for transactional creator events (new client booking, Pro activation, etc.).
 */
export async function notifyCreatorEvent(opts: {
  userId: string;
  type: 'enquiry' | 'billing' | 'announcement' | 'promo' | 'system';
  title: string;
  message: string;
  actionUrl?: string;
  actionText?: string;
  imageUrl?: string;
}): Promise<void> {
  try {
    await prisma.inAppNotification.create({
      data: {
        userId: opts.userId,
        type: opts.type,
        title: opts.title,
        message: opts.message,
        actionUrl: opts.actionUrl,
        actionText: opts.actionText,
        imageUrl: opts.imageUrl,
      },
    });
  } catch (err) {
    console.warn('[notifyCreatorEvent] In-App save warning:', err);
  }

  let tid: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      sendWebPushToUsers([opts.userId], {
        title: opts.title,
        message: opts.message,
        actionUrl: opts.actionUrl,
        imageUrl: opts.imageUrl,
        tag: `cuzmify-${opts.type}`,
      }),
      new Promise<void>((resolve) => {
        tid = setTimeout(resolve, 3500);
      }),
    ]);
  } catch (err) {
    console.warn('[notifyCreatorEvent] Web Push warning:', err);
  } finally {
    if (tid) clearTimeout(tid);
  }
}
