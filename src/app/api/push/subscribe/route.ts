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

export async function POST(req: Request) {
  try {
    const userId = await resolveSessionUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const endpoint = String(body.endpoint || '').trim();
    const p256dh = String(body.keys?.p256dh || body.p256dh || '').trim();
    const authKey = String(body.keys?.auth || body.auth || '').trim();
    const userAgent = typeof body.userAgent === 'string' ? body.userAgent.slice(0, 240) : undefined;

    if (!endpoint || !p256dh || !authKey) {
      return NextResponse.json({ error: 'Invalid push subscription payload.' }, { status: 400 });
    }

    await prisma.pushSubscription.upsert({
      where: { endpoint },
      update: { userId, p256dh, auth: authKey, userAgent },
      create: { userId, endpoint, p256dh, auth: authKey, userAgent },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('[POST /api/push/subscribe Error]:', err);
    return NextResponse.json({ error: err?.message || 'Failed to save subscription' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const userId = await resolveSessionUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const endpoint = String(body.endpoint || '').trim();
    if (!endpoint) {
      return NextResponse.json({ error: 'Missing endpoint' }, { status: 400 });
    }

    await prisma.pushSubscription.deleteMany({
      where: { endpoint, userId },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to remove subscription' }, { status: 500 });
  }
}
