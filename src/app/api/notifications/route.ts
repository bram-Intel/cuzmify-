import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';

async function resolveSessionUserId(): Promise<string | null> {
  const session = await auth();
  if (session?.user?.id) return session.user.id;
  if (session?.user?.email) {
    const u = await prisma.user.findUnique({ where: { email: session.user.email }, select: { id: true } });
    return u?.id || null;
  }
  return null;
}

/**
 * GET /api/notifications
 * Returns the signed-in creator's recent in-app notifications + unread badge count.
 */
export async function GET() {
  try {
    const userId = await resolveSessionUserId();
    if (!userId) {
      return NextResponse.json({ notifications: [], unreadCount: 0 }, { status: 401 });
    }

    const [notifications, unreadCount] = await Promise.all([
      prisma.inAppNotification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      prisma.inAppNotification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return NextResponse.json(
      { notifications, unreadCount },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    return NextResponse.json({ notifications: [], unreadCount: 0, warning: err?.message });
  }
}

/**
 * PATCH /api/notifications
 * Marks a single notification (`notificationId`) or all (`markAll: true`) as read.
 */
export async function PATCH(req: Request) {
  try {
    const userId = await resolveSessionUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    if (body.markAll) {
      await prisma.inAppNotification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
      return NextResponse.json({ success: true });
    }

    const notificationId = String(body.notificationId || '').trim();
    if (!notificationId) {
      return NextResponse.json({ error: 'Missing notificationId or markAll' }, { status: 400 });
    }

    await prisma.inAppNotification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true, readAt: new Date() },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update notifications' }, { status: 500 });
  }
}
