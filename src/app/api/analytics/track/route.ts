import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const ALLOWED_EVENTS = new Set(['page_view', 'whatsapp_click']);

const BOT_UA_PATTERN =
  /bot|crawler|spider|preview|whatsapp|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|telegrambot|headless|lighthouse|pingdom|uptimerobot/i;

/**
 * Public lightweight analytics beacon (`POST /api/analytics/track`).
 * Records human `page_view` and `whatsapp_click` events for published creator sites.
 */
export async function POST(req: Request) {
  try {
    const ua = req.headers.get('user-agent') || '';
    if (BOT_UA_PATTERN.test(ua)) {
      return NextResponse.json({ ok: true, ignored: 'bot' });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const siteId = String(body.siteId || '').trim();
    const eventType = String(body.eventType || '').trim();
    const path = typeof body.path === 'string' ? body.path.slice(0, 180) : undefined;
    const referrer = typeof body.referrer === 'string' ? body.referrer.slice(0, 240) : undefined;

    if (!siteId || !ALLOWED_EVENTS.has(eventType)) {
      return NextResponse.json({ error: 'Invalid siteId or eventType' }, { status: 400 });
    }

    const exists = await prisma.site.findUnique({
      where: { id: siteId },
      select: { id: true },
    });
    if (!exists) {
      return NextResponse.json({ ok: false }, { status: 404 });
    }

    await prisma.siteEvent.create({
      data: {
        siteId,
        eventType,
        path,
        referrer,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.warn('[Analytics Track Warning]:', err);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
