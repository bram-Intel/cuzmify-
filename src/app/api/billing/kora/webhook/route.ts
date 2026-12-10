import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { verifyKorapayWebhookSignature } from '@/lib/billing';
import { fulfillProPayment } from '@/lib/billing-fulfillment';
import { fulfillDomainOrderPayment, fulfillDomainRenewalPayment } from '@/lib/domain-registrar';

/**
 * Signed KoraPay Webhook (`POST /api/billing/kora/webhook`)
 * Verifies `x-korapay-signature` HMAC-SHA256 over `JSON.stringify(payload.data)`
 * and idempotently fulfills Pro upgrades, promo redemptions, and creator referral commissions.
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
      const meta = (data.metadata && typeof data.metadata === 'object' ? data.metadata : {}) as Record<string, any>;
      if (reference.startsWith('czren_') || meta.orderType === 'domain_renewal') {
        const renewResult = await fulfillDomainRenewalPayment(reference);
        console.info(
          `[kora-webhook] Processed domain renewal charge.success ref=${reference} domain=${renewResult.domain || 'unknown'} status=${renewResult.status || 'none'}`
        );
      } else if (reference.startsWith('czdom_') || meta.orderType === 'domain_purchase') {
        const domResult = await fulfillDomainOrderPayment(reference);
        console.info(
          `[kora-webhook] Processed domain charge.success ref=${reference} domain=${domResult.domain || 'unknown'} status=${domResult.status || 'none'}`
        );
      } else {
        const resolvedSiteId = await fulfillProPayment({
          reference,
          siteId: meta.siteId || null,
          userId: meta.userId || null,
          cycle: meta.cycle || null,
        });
        console.info(`[kora-webhook] Processed charge.success for ref=${reference} site=${resolvedSiteId || 'none'}`);
      }
    } else if (event === 'charge.failed' && reference) {
      if (reference.startsWith('czdom_') || reference.startsWith('czren_')) {
        await prisma.domainOrder.updateMany({
          where: { reference, status: 'pending_payment' },
          data: { status: 'payment_failed' },
        });
      } else {
        await prisma.paymentRecord.updateMany({
          where: { reference, status: 'pending' },
          data: { status: 'failed' },
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('[KoraPay Webhook Error]:', err);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
