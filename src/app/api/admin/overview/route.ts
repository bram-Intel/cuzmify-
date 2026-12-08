import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdminActor } from '@/lib/admin-auth';

export async function GET() {
  const admin = await requireAdminActor();
  if (!admin) {
    return NextResponse.json({ error: 'Forbidden: Founder admin access required.' }, { status: 403 });
  }

  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      proUsers,
      totalSites,
      liveSites,
      totalEnquiries,
      views30d,
      whatsappClicks30d,
      payments,
      users,
      promos,
      referrals,
      kycProfiles,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { plan: 'pro' } }),
      prisma.site.count(),
      prisma.site.count({ where: { status: 'live' } }),
      prisma.enquiry.count().catch(() => 0),
      prisma.siteEvent.count({ where: { eventType: 'page_view', createdAt: { gte: thirtyDaysAgo } } }).catch(() => 0),
      prisma.siteEvent
        .count({ where: { eventType: 'whatsapp_click', createdAt: { gte: thirtyDaysAgo } } })
        .catch(() => 0),
      prisma.paymentRecord
        .findMany({
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: {
            user: { select: { id: true, name: true, email: true } },
            site: { select: { id: true, name: true, subdomain: true } },
          },
        })
        .catch(() => []),
      prisma.user.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          plan: true,
          referredByCode: true,
          createdAt: true,
          sites: {
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              name: true,
              subdomain: true,
              customDomain: true,
              status: true,
              plan: true,
              category: true,
              _count: { select: { enquiries: true, events: true } },
            },
          },
        },
      }),
      prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }).catch(() => []),
      prisma.referralCommission
        .findMany({
          orderBy: { createdAt: 'desc' },
          take: 100,
          include: {
            referrer: { select: { id: true, name: true, email: true, referralPayoutAccount: true } },
            referred: { select: { id: true, name: true, email: true } },
          },
        })
        .catch(() => []),
      prisma.vendorKycProfile
        .findMany({
          orderBy: { createdAt: 'desc' },
          take: 100,
          include: {
            user: { select: { id: true, name: true, email: true, plan: true } },
          },
        })
        .catch(() => []),
    ]);

    const successfulPayments = payments.filter(
      (p: { status: string; currency: string; amountMinor: number }) => p.status === 'success' && p.currency === 'NGN'
    );
    const totalRevenueNgn = Math.round(
      successfulPayments.reduce((sum: number, p: { amountMinor: number }) => sum + (p.amountMinor || 0), 0) / 100
    );
    const pendingReferralPayoutNgn = Math.round(
      referrals
        .filter((r: { status: string }) => r.status === 'pending' || r.status === 'approved')
        .reduce((sum: number, r: { commissionMinor: number }) => sum + (r.commissionMinor || 0), 0) / 100
    );
    const pendingKycCount = kycProfiles.filter((k: { status: string }) => k.status === 'pending').length;

    return NextResponse.json({
      admin,
      kpis: {
        totalUsers,
        proUsers,
        totalSites,
        liveSites,
        totalEnquiries,
        views30d,
        whatsappClicks30d,
        totalRevenueNgn,
        pendingReferralPayoutNgn,
        pendingKycCount,
        koraConfigured: Boolean((process.env.KORAPAY_SECRET_KEY || '').trim()),
        blobConfigured: Boolean((process.env.BLOB_READ_WRITE_TOKEN || '').trim()),
      },
      users,
      payments,
      promos,
      referrals,
      kycProfiles,
    });
  } catch (err: any) {
    console.error('[GET /api/admin/overview Error]:', err);
    return NextResponse.json({ error: err?.message || 'Failed to load admin overview' }, { status: 500 });
  }
}
