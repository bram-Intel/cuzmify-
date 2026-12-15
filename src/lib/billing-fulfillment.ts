import { prisma } from '@/lib/prisma';
import { sendProUpgradeEmail } from '@/lib/email';
import { notifyCreatorEvent } from '@/lib/push-server';
import { calculateReferralCommissionMinor } from '@/lib/promo-utils';
import { revalidatePublicSiteCache } from '@/lib/public-site-loader';

/**
 * Idempotently fulfills a completed Cuzmify Pro upgrade:
 * 1. Marks PaymentRecord as `success` (only once)
 * 2. Upgrades Site & User to `pro`
 * 3. Increments PromoCode.usedCount if a promo code was used
 * 4. Credits a 20% ReferralCommission to the referring creator if the user signed up via `?ref=<slug>`
 * 5. Sends the branded Welcome to Cuzmify Pro Zoho email
 */
export async function fulfillProPayment(opts: {
  reference: string;
  siteId?: string | null;
  userId?: string | null;
  cycle?: string | null;
}): Promise<string | null> {
  const existingPay = await prisma.paymentRecord.findUnique({
    where: { reference: opts.reference },
    select: {
      id: true,
      userId: true,
      siteId: true,
      amountMinor: true,
      currency: true,
      promoCode: true,
      referralCode: true,
      status: true,
    },
  });

  const resolvedSiteId = opts.siteId || existingPay?.siteId || null;
  const resolvedUserId = opts.userId || existingPay?.userId || null;

  const updatedPay = await prisma.paymentRecord.updateMany({
    where: { reference: opts.reference, status: { not: 'success' } },
    data: { status: 'success' },
  });

  const isFirstFulfillment = updatedPay.count > 0;

  let upgradedSiteName: string | null = null;
  if (resolvedSiteId) {
    const s = await prisma.site.update({
      where: { id: resolvedSiteId },
      data: { plan: 'pro' },
      select: { name: true },
    });
    upgradedSiteName = s.name;
  }

  let upgradedUser: { id: string; email: string; name: string | null; referredByCode: string | null } | null = null;
  if (resolvedUserId) {
    upgradedUser = await prisma.user.update({
      where: { id: resolvedUserId },
      data: { plan: 'pro' },
      select: { id: true, email: true, name: true, referredByCode: true },
    });
  }

  // Immediately clear cached live-site payloads so Pro perks (watermark removal) take effect right away
  revalidatePublicSiteCache();

  if (isFirstFulfillment) {
    // 1. Increment promo redemption counter
    if (existingPay?.promoCode) {
      await prisma.promoCode
        .updateMany({
          where: { code: existingPay.promoCode },
          data: { usedCount: { increment: 1 } },
        })
        .catch(() => {});
    }

    // 2. Credit 20% creator referral commission on paid subscriptions
    const refSlug = (existingPay?.referralCode || upgradedUser?.referredByCode || '').trim().toLowerCase();
    const netMinor = existingPay?.amountMinor || 0;
    if (refSlug && netMinor > 0 && upgradedUser?.id) {
      try {
        const referrerSite = await prisma.site.findFirst({
          where: {
            OR: [
              { subdomain: { equals: refSlug, mode: 'insensitive' } },
              { id: refSlug },
            ],
          },
          select: { userId: true, subdomain: true },
        });

        if (referrerSite && referrerSite.userId !== upgradedUser.id) {
          const commissionMinor = calculateReferralCommissionMinor(netMinor);
          if (commissionMinor > 0) {
            await prisma.referralCommission.upsert({
              where: { paymentReference: opts.reference },
              update: {},
              create: {
                referrerUserId: referrerSite.userId,
                referrerSlug: referrerSite.subdomain || refSlug,
                referredUserId: upgradedUser.id,
                paymentReference: opts.reference,
                commissionMinor,
                currency: existingPay?.currency || 'NGN',
                status: 'pending',
              },
            });
          }
        }
      } catch (refErr) {
        console.warn('[Billing Fulfillment] Referral commission warning:', refErr);
      }
    }

    // 3. Send branded Pro welcome email via Zoho + In-App / Web Push confirmation
    if (upgradedUser?.id) {
      await notifyCreatorEvent({
        userId: upgradedUser.id,
        type: 'billing',
        title: 'Cuzmify Pro Activated!',
        message: `Your upgrade for ${upgradedSiteName || 'your site'} is live. Connect your custom domain anytime in Studio.`,
        actionUrl: '/dashboard',
        actionText: 'Open Dashboard',
      });
    }
    if (upgradedUser?.email) {
      let tid: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          sendProUpgradeEmail(upgradedUser.email, {
            ownerName: upgradedUser.name,
            siteName: upgradedSiteName,
            planLabel: opts.cycle === 'monthly' ? 'Cuzmify Pro (Monthly)' : 'Cuzmify Pro (Annual)',
          }),
          new Promise<void>((resolve) => {
            tid = setTimeout(resolve, 4500);
          }),
        ]);
      } catch (mailErr) {
        console.warn('[Billing Fulfillment] Pro welcome email warning:', mailErr);
      } finally {
        if (tid) clearTimeout(tid);
      }
    }
  }

  return resolvedSiteId;
}
