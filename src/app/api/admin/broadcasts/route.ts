import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminActor } from '@/lib/admin-auth';
import { sendWebPushToUsers, isWebPushConfigured } from '@/lib/push-server';
import { sendPromotionalCampaignEmail, isEmailConfigured } from '@/lib/email';

const VALID_CHANNELS = new Set(['IN_APP', 'PUSH', 'EMAIL']);

export async function GET() {
  const admin = await requireAdminActor();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const [campaigns, subscribedDeviceCount] = await Promise.all([
      prisma.notificationCampaign.findMany({
        orderBy: { createdAt: 'desc' },
        take: 40,
        include: {
          _count: {
            select: {
              notifications: { where: { isRead: true } },
            },
          },
        },
      }),
      prisma.pushSubscription.count().catch(() => 0),
    ]);

    return NextResponse.json({
      campaigns: campaigns.map((c: any) => ({
        ...c,
        channels: (() => {
          try {
            return JSON.parse(c.channels) as string[];
          } catch {
            return ['IN_APP'];
          }
        })(),
        readCount: c._count.notifications,
      })),
      subscribedDeviceCount,
      pushConfigured: isWebPushConfigured(),
      emailConfigured: isEmailConfigured(),
    });
  } catch (err: any) {
    return NextResponse.json({
      campaigns: [],
      subscribedDeviceCount: 0,
      pushConfigured: isWebPushConfigured(),
      emailConfigured: isEmailConfigured(),
      warning: err?.message,
    });
  }
}

/**
 * POST /api/admin/broadcasts
 * Unified founder multi-channel campaign sender (In-App Bell + Web Push + Zoho Promotional Email),
 * modeled on Jureb's multi-channel broadcast architecture.
 */
export async function POST(req: Request) {
  const admin = await requireAdminActor();
  if (!admin) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  try {
    const body = await req.json();
    const title = String(body.title || '').trim().slice(0, 120);
    const message = String(body.message || '').trim().slice(0, 2000);
    const rawChannels = Array.isArray(body.channels) ? body.channels : ['IN_APP'];
    const channels = Array.from(
      new Set(rawChannels.map((c: unknown) => String(c).toUpperCase()).filter((c: string) => VALID_CHANNELS.has(c)))
    );

    const audiencePlan = ['ALL', 'free', 'pro', 'SPECIFIC'].includes(body.audiencePlan)
      ? String(body.audiencePlan)
      : 'ALL';
    const specificUserIds = Array.isArray(body.userIds)
      ? body.userIds.map((id: unknown) => String(id).trim()).filter(Boolean)
      : [];
    const actionUrl = typeof body.actionUrl === 'string' && body.actionUrl.trim() ? body.actionUrl.trim().slice(0, 300) : '/dashboard';
    const actionText = typeof body.actionText === 'string' && body.actionText.trim() ? body.actionText.trim().slice(0, 60) : 'Open Cuzmify';
    const imageUrl = typeof body.imageUrl === 'string' && body.imageUrl.trim() ? body.imageUrl.trim().slice(0, 500) : null;

    if (!title || !message) {
      return NextResponse.json({ error: 'Title and message are required.' }, { status: 400 });
    }
    if (channels.length === 0) {
      return NextResponse.json({ error: 'Select at least one delivery channel (In-App, Push, or Email).' }, { status: 400 });
    }

    // Resolve target creators
    const whereClause =
      audiencePlan === 'SPECIFIC'
        ? { id: { in: specificUserIds } }
        : audiencePlan === 'free' || audiencePlan === 'pro'
          ? { plan: audiencePlan }
          : {};

    const recipients = await prisma.user.findMany({
      where: whereClause,
      select: { id: true, email: true, name: true },
      take: 500,
    });

    if (recipients.length === 0) {
      return NextResponse.json({ error: 'No matching creators found for this target audience.' }, { status: 400 });
    }

    const campaign = await prisma.notificationCampaign.create({
      data: {
        title,
        message,
        channels: JSON.stringify(channels),
        audiencePlan,
        targetCount: recipients.length,
        actionUrl,
        actionText,
        imageUrl: imageUrl || undefined,
        sentByEmail: admin.email,
      },
    });

    const recipientIds: string[] = recipients.map((u: { id: string }) => u.id);
    let inAppSent = 0;
    let pushSent = 0;
    let pushFailed = 0;
    let emailSent = 0;
    let emailFailed = 0;

    // 1. In-App Notification Center
    if (channels.includes('IN_APP')) {
      const created = await prisma.inAppNotification.createMany({
        data: recipientIds.map((userId) => ({
          userId,
          campaignId: campaign.id,
          type: channels.includes('EMAIL') ? 'promo' : 'announcement',
          title,
          message,
          imageUrl: imageUrl || undefined,
          actionUrl,
          actionText,
        })),
      });
      inAppSent = created.count;
    }

    // 2. Browser Web Push (VAPID)
    if (channels.includes('PUSH')) {
      const pushRes = await sendWebPushToUsers(recipientIds, {
        title,
        message,
        actionUrl,
        imageUrl,
        tag: `cuzmify-campaign-${campaign.id}`,
      });
      pushSent = pushRes.sent;
      pushFailed = pushRes.failed;
    }

    // 3. Branded Promotional Email via Zoho SMTP (batched concurrency of 4)
    if (channels.includes('EMAIL')) {
      const batchSize = 4;
      for (let i = 0; i < recipients.length; i += batchSize) {
        const batch = recipients.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (u: { id: string; email: string | null; name: string | null }) => {
            if (!u.email) return;
            try {
              const ok = await sendPromotionalCampaignEmail(u.email, {
                recipientName: u.name,
                subject: title,
                message,
                imageUrl,
                ctaLabel: actionText,
                ctaUrl: actionUrl,
              });
              if (ok) emailSent++;
              else emailFailed++;
            } catch {
              emailFailed++;
            }
          })
        );
      }
    }

    const updatedCampaign = await prisma.notificationCampaign.update({
      where: { id: campaign.id },
      data: { inAppSent, pushSent, pushFailed, emailSent, emailFailed },
    });

    return NextResponse.json({
      success: true,
      campaign: {
        ...updatedCampaign,
        channels,
      },
    });
  } catch (err: any) {
    console.error('[POST /api/admin/broadcasts Error]:', err);
    return NextResponse.json({ error: err?.message || 'Broadcast failed' }, { status: 500 });
  }
}
