import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyKorapayWebhookSignature } from '@/lib/billing';
import { sendProUpgradeEmail } from '@/lib/email';

/**
 * Signed KoraPay Webhook (`POST /api/billing/kora/webhook`)
 * Verifies `x-korapay-signature` HMAC-SHA256 over `JSON.stringify(payload.data)`
 * and idempotently upgrades the user & site to Cuzmify Pro on `charge.success`.
 */
export async function POST(req: Request) {
  const secret = (process.env.KORAPAY_SECRET_KEY || process.env.KORA_SECRET_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '');

  if (!secret) {
    return NextResponse.json({ error: 'KoraPay is not configured' }, { status: 400 });
  }

  const signature = req.headers.get('x-korapay-signature') || '';
  if (!signature) {
    return NextResponse.json({ error: 'Missing x-korapay-signature header' }, { status: 401 });
  }

  let payload: { event?: string; data?: Record<string, any> };
  try {
    payload = (await req.json()) as { event?: string; data?: Record<string, any> };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  if (!payload?.data || !verifyKorapayWebhookSignature(payload.data, signature, secret)) {
    return NextResponse.json({ error: 'Invalid KoraPay webhook signature' }, { status: 401 });
  }

  try {
    const event = String(payload.event || '').toLowerCase();
    const data = payload.data;
    const reference = String(data.reference || data.payment_reference || '').trim();

    if (event === 'charge.success' && reference) {
      const existingPay = await prisma.paymentRecord.findUnique({
        where: { reference },
        select: { id: true, userId: true, siteId: true, status: true },
      });

      const meta = (data.metadata && typeof data.metadata === 'object' ? data.metadata : {}) as Record<string, any>;
      const resolvedSiteId = String(meta.siteId || existingPay?.siteId || '').trim() || null;
      const resolvedUserId = String(meta.userId || existingPay?.userId || '').trim() || null;

      const updatedPay = await prisma.paymentRecord.updateMany({
        where: { reference, status: { not: 'success' } },
        data: { status: 'success' },
      });

      let upgradedSiteName: string | null = null;
      if (resolvedSiteId) {
        const s = await prisma.site.update({
          where: { id: resolvedSiteId },
          data: { plan: 'pro' },
          select: { name: true },
        });
        upgradedSiteName = s.name;
      }

      if (resolvedUserId) {
        const u = await prisma.user.update({
          where: { id: resolvedUserId },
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
          } catch (mailErr) {
            console.warn('[Kora Webhook] Pro welcome email warning:', mailErr);
          } finally {
            if (tid) clearTimeout(tid);
          }
        }
      }

      console.info(`[kora-webhook] Processed charge.success for ref=${reference} site=${resolvedSiteId || 'none'}`);
    } else if (event === 'charge.failed' && reference) {
      await prisma.paymentRecord.updateMany({
        where: { reference, status: 'pending' },
        data: { status: 'failed' },
      });
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('[KoraPay Webhook Error]:', err);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
