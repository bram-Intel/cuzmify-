import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyPaystackWebhookSignature } from '@/lib/billing';
import { sendProUpgradeEmail } from '@/lib/email';
import { revalidatePublicSiteCache } from '@/lib/public-site-loader';

/**
 * Signed Paystack Webhook (`POST /api/billing/paystack/webhook`)
 * Verifies `x-paystack-signature` HMAC-SHA512 and upgrades the user/site to Pro asynchronously.
 */
export async function POST(req: Request) {
  const secret = (process.env.PAYSTACK_SECRET_KEY || '').trim().replace(/^["']|["']$/g, '');
  if (!secret) {
    return NextResponse.json({ error: 'Paystack not configured' }, { status: 400 });
  }

  const signature = req.headers.get('x-paystack-signature') || '';
  const rawBody = await req.text();

  if (!signature || !verifyPaystackWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  try {
    const event = JSON.parse(rawBody);
    if (event?.event === 'charge.success' && event?.data?.reference) {
      const ref: string = event.data.reference;
      const meta = event.data.metadata || {};

      const updatedPay = await prisma.paymentRecord.updateMany({
        where: { reference: ref, status: { not: 'success' } },
        data: { status: 'success' },
      });

      let upgradedSiteName: string | null = null;
      if (meta.siteId) {
        const s = await prisma.site.update({
          where: { id: meta.siteId },
          data: { plan: 'pro' },
          select: { id: true, name: true, subdomain: true, domain: true, customDomain: true },
        });
        upgradedSiteName = s.name;
        revalidatePublicSiteCache(s);
      }
      if (meta.userId) {
        const u = await prisma.user.update({
          where: { id: meta.userId },
          data: { plan: 'pro' },
          select: { email: true, name: true },
        });
        if (updatedPay.count > 0 && u.email) {
          let tid: ReturnType<typeof setTimeout> | undefined;
          try {
            await Promise.race([
              sendProUpgradeEmail(u.email, {
                ownerName: u.name,
                siteName: upgradedSiteName,
                planLabel: meta.cycle === 'monthly' ? 'Cuzmify Pro (Monthly)' : 'Cuzmify Pro (Annual)',
              }),
              new Promise<void>((resolve) => {
                tid = setTimeout(resolve, 4500);
              }),
            ]);
          } catch {} finally {
            if (tid) clearTimeout(tid);
          }
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('[Paystack Webhook Error]:', err);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
