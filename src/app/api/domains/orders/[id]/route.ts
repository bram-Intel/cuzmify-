import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { fulfillDomainOrderPayment, fulfillDomainRenewalPayment } from '@/lib/domain-registrar';

const KORAPAY_API_BASE = 'https://api.korapay.com/merchant/api/v1';

function getKoraSecretKey(): string {
  return (process.env.KORAPAY_SECRET_KEY || process.env.KORA_SECRET_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '');
}

async function resolveSessionUser() {
  const session = await auth();
  if (!session?.user?.email && !session?.user?.id) return null;
  return session.user.id
    ? prisma.user.findUnique({ where: { id: session.user.id } })
    : prisma.user.findUnique({ where: { email: session.user.email! } });
}

/**
 * POST /api/domains/orders/[id]
 * - action="verify": Checks live KoraPay charge status for a pending_payment order and auto-provisions if paid.
 * - action="retry": Verifies KoraPay payment is paid, resets provisioning_failed -> pending_payment, and retries registrar provisioning.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await resolveSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || 'verify').toLowerCase();

    const order = await prisma.domainOrder.findUnique({ where: { id } });
    if (!order || order.userId !== user.id) {
      return NextResponse.json({ error: 'Domain order not found.' }, { status: 404 });
    }

    if (order.status === 'active') {
      return NextResponse.json({
        success: true,
        status: 'active',
        domain: order.domain,
        message: `${order.domain} is already registered and live!`,
      });
    }

    const koraSecret = getKoraSecretKey();
    if (!koraSecret) {
      return NextResponse.json(
        { error: 'Payment verification gateway is unavailable right now.' },
        { status: 503 }
      );
    }

    // Always verify live payment status directly with KoraPay before provisioning or retrying
    const verifyRes = await fetch(
      `${KORAPAY_API_BASE}/charges/${encodeURIComponent(order.reference)}`,
      {
        headers: { Authorization: `Bearer ${koraSecret}` },
        cache: 'no-store',
      }
    );
    const verifyData = await verifyRes.json().catch(() => null);
    const koraStatus = String(verifyData?.data?.status || '').toLowerCase();

    if (!verifyRes.ok || koraStatus !== 'success') {
      if (koraStatus === 'failed' || koraStatus === 'expired') {
        await prisma.domainOrder.update({
          where: { id: order.id },
          data: { status: 'payment_failed', errorMessage: `Payment ${koraStatus} on Kora.` },
        });
      }
      return NextResponse.json({
        success: false,
        status: koraStatus === 'failed' || koraStatus === 'expired' ? 'payment_failed' : order.status,
        paymentStatus: koraStatus || 'unpaid',
        message:
          koraStatus === 'failed' || koraStatus === 'expired'
            ? `This payment was ${koraStatus}. You can cancel this order and start a fresh checkout.`
            : 'Payment has not completed yet. If you closed checkout early, cancel this order or start a fresh checkout.',
      });
    }

    // If retrying a failed registrar provisioning after verified payment, re-arm to pending_payment first
    if (action === 'retry' && order.status === 'provisioning_failed') {
      await prisma.domainOrder.update({
        where: { id: order.id },
        data: { status: 'pending_payment', errorMessage: null },
      });
    }

    const isRenewal = order.orderType === 'renewal' || order.reference.startsWith('czren_');
    const result = isRenewal
      ? await fulfillDomainRenewalPayment(order.reference)
      : await fulfillDomainOrderPayment(order.reference);
    if (result.status === 'active') {
      return NextResponse.json({
        success: true,
        status: 'active',
        domain: order.domain,
        message: isRenewal
          ? `✓ Payment verified! ${order.domain} has been renewed for +1 year.`
          : `✓ Payment verified! ${order.domain} is now registered and connected to your site.`,
      });
    }

    return NextResponse.json({
      success: false,
      status: result.status || 'provisioning_failed',
      domain: order.domain,
      message:
        result.error ||
        `Payment was confirmed, but registrar setup paused. Share reference ${order.reference} with support for immediate assistance.`,
    });
  } catch (err: any) {
    console.error('[POST /api/domains/orders/[id] Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Could not check domain order status.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/domains/orders/[id]
 * Dismisses/cancels an unpaid or failed domain order so users keep their order list clean.
 * Never deletes active or paid provisioning orders.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await resolveSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const order = await prisma.domainOrder.findUnique({ where: { id } });
    if (!order || order.userId !== user.id) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    if (order.status === 'active' || order.status === 'provisioning') {
      return NextResponse.json(
        { error: 'Active or currently provisioning domain orders cannot be cancelled.' },
        { status: 400 }
      );
    }

    await prisma.domainOrder.delete({ where: { id: order.id } });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to cancel domain order.' },
      { status: 500 }
    );
  }
}
