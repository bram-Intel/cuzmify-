import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { PRO_PRICING, verifySiteActivationCode } from '@/lib/billing';
import { calculatePromoDiscount } from '@/lib/promo-utils';
import { fulfillProPayment } from '@/lib/billing-fulfillment';

const KORAPAY_API_BASE = 'https://api.korapay.com/merchant/api/v1';

function getKoraSecretKey(): string {
  return (process.env.KORAPAY_SECRET_KEY || process.env.KORA_SECRET_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '');
}

async function resolveSessionUser() {
  const session = await auth();
  if (!session?.user?.email && !session?.user?.id) return null;
  const user = session.user.id
    ? await prisma.user.findUnique({ where: { id: session.user.id } })
    : await prisma.user.findUnique({ where: { email: session.user.email! } });
  return user;
}

/**
 * POST /api/billing/upgrade
 * Mode A (`action: 'kora'` | `'checkout'` | `'paystack'`): Validates optional promo code and
 * initializes KoraPay checkout (or unlocks immediately for 100% Free Pro VIP promo codes).
 * Mode B (`action: 'code'`): Verifies legacy Founder Pro Activation Code if supplied.
 */
export async function POST(req: Request) {
  try {
    const user = await resolveSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
    }

    const body = await req.json();
    const {
      siteId,
      cycle = 'annual',
      action = 'kora',
      activationCode = '',
      promoCode = '',
    } = body;

    let site =
      siteId && siteId !== 'proj_default'
        ? await prisma.site.findUnique({ where: { id: siteId } })
        : await prisma.site.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' } });

    if (!site || site.userId !== user.id) {
      return NextResponse.json({ error: 'Save your website first before upgrading.' }, { status: 400 });
    }

    // Legacy Activation Code support (dormant unless called explicitly)
    if (action === 'code') {
      if (!activationCode || !verifySiteActivationCode(site.id, activationCode)) {
        return NextResponse.json({ error: 'Invalid activation code.' }, { status: 400 });
      }
      const ref = `manual_${site.id}_${Date.now()}`;
      await prisma.paymentRecord.create({
        data: {
          userId: user.id,
          siteId: site.id,
          reference: ref,
          provider: 'manual_transfer',
          amountMinor: PRO_PRICING.NGN.annual.amountMinor,
          currency: 'NGN',
          plan: 'pro',
          status: 'pending',
        },
      });
      await fulfillProPayment({ reference: ref, siteId: site.id, userId: user.id, cycle: 'annual' });
      return NextResponse.json({
        success: true,
        plan: 'pro',
        unlockedImmediately: true,
        message: 'Cuzmify Pro activated!',
      });
    }

    const billingCurr = 'NGN' as const;
    const billingCycle = cycle === 'monthly' ? 'monthly' : 'annual';
    const priceInfo = PRO_PRICING[billingCurr][billingCycle];

    // Optional Promo Code evaluation
    let appliedPromoCode: string | null = null;
    let discountAmountMajor = 0;
    let finalAmountMajor: number = priceInfo.amountMajor;

    const cleanPromo = String(promoCode || '').trim().toUpperCase();
    if (cleanPromo) {
      const promoRecord = await prisma.promoCode.findUnique({ where: { code: cleanPromo } });
      const calc = calculatePromoDiscount(promoRecord, priceInfo.amountMajor);
      if (!calc.valid) {
        return NextResponse.json({ error: calc.reason || 'Invalid promo code.' }, { status: 400 });
      }
      appliedPromoCode = promoRecord!.code;
      discountAmountMajor = calc.discountAmountMajor;
      finalAmountMajor = calc.finalAmountMajor;
    }

    const reference = `czk_${site.id.slice(-8)}_${Date.now()}`;

    // Instant 100% Free Pro VIP promo unlock (no Kora checkout needed)
    if (appliedPromoCode && finalAmountMajor === 0) {
      await prisma.paymentRecord.create({
        data: {
          userId: user.id,
          siteId: site.id,
          reference,
          provider: 'promo_comp',
          amountMinor: 0,
          discountMinor: discountAmountMajor * 100,
          promoCode: appliedPromoCode,
          referralCode: user.referredByCode || undefined,
          currency: billingCurr,
          plan: 'pro',
          status: 'pending',
        },
      });
      await fulfillProPayment({ reference, siteId: site.id, userId: user.id, cycle: billingCycle });
      return NextResponse.json({
        success: true,
        unlockedImmediately: true,
        plan: 'pro',
        message: `Promo code ${appliedPromoCode} applied — Cuzmify Pro unlocked!`,
      });
    }

    // Automated KoraPay Checkout
    const koraSecret = getKoraSecretKey();
    if (!koraSecret) {
      return NextResponse.json(
        {
          gatewayConfigured: false,
          paystackConfigured: false,
          siteId: site.id,
          message: 'Online payment gateway is being finalized. Please try again shortly.',
        },
        { status: 200 }
      );
    }

    const origin = (process.env.NEXT_PUBLIC_APP_URL || '').trim() || new URL(req.url).origin;

    const koraRes = await fetch(`${KORAPAY_API_BASE}/charges/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${koraSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: finalAmountMajor,
        currency: billingCurr,
        reference,
        narration: `Cuzmify Pro (${billingCycle}) — ${site.name}`.slice(0, 100),
        redirect_url: `${origin}/api/billing/upgrade?siteId=${encodeURIComponent(site.id)}&reference=${encodeURIComponent(reference)}`,
        notification_url: `${origin}/api/billing/kora/webhook`,
        customer: {
          name: user.name || site.name || 'Cuzmify Creator',
          email: user.email,
        },
        metadata: {
          userId: user.id,
          siteId: site.id,
          cycle: billingCycle,
          plan: 'pro',
          ...(appliedPromoCode ? { promoCode: appliedPromoCode } : {}),
        },
      }),
    });

    const koraData = await koraRes.json().catch(() => null);
    const checkoutUrl = koraData?.data?.checkout_url;
    if (!koraRes.ok || !koraData?.status || !checkoutUrl) {
      console.error('[KoraPay Initialize Error]:', koraRes.status, koraData);
      return NextResponse.json(
        { error: koraData?.message || 'Failed to initialize Kora checkout. Please try again.' },
        { status: 502 }
      );
    }

    await prisma.paymentRecord.create({
      data: {
        userId: user.id,
        siteId: site.id,
        reference,
        provider: 'korapay',
        amountMinor: finalAmountMajor * 100,
        discountMinor: discountAmountMajor * 100,
        promoCode: appliedPromoCode || undefined,
        referralCode: user.referredByCode || undefined,
        currency: billingCurr,
        plan: 'pro',
        status: 'pending',
      },
    });

    return NextResponse.json({
      gatewayConfigured: true,
      paystackConfigured: true,
      provider: 'korapay',
      authorizationUrl: checkoutUrl,
      reference,
    });
  } catch (err: any) {
    console.error('[POST /api/billing/upgrade Error]:', err);
    return NextResponse.json({ error: err?.message || 'Billing error' }, { status: 500 });
  }
}

/**
 * GET /api/billing/upgrade?reference=...&siteId=...
 * KoraPay redirect callback verification: verifies charge with Kora API v1 and unlocks Pro.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const reference = searchParams.get('reference') || searchParams.get('trxref') || '';
  const siteId = searchParams.get('siteId') || '';
  const koraSecret = getKoraSecretKey();

  if (!reference || !koraSecret) {
    return NextResponse.redirect(new URL(`/studio?projectId=${encodeURIComponent(siteId || 'proj_default')}`, req.url));
  }

  try {
    const verifyRes = await fetch(`${KORAPAY_API_BASE}/charges/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${koraSecret}` },
    });
    const verifyData = await verifyRes.json().catch(() => null);

    if (verifyRes.ok && verifyData?.status === true && verifyData?.data?.status === 'success') {
      const meta = verifyData.data.metadata || {};
      const resolvedSiteId = await fulfillProPayment({
        reference,
        siteId: meta.siteId || siteId || null,
        userId: meta.userId || null,
        cycle: meta.cycle || null,
      });

      return NextResponse.redirect(
        new URL(`/studio?projectId=${encodeURIComponent(resolvedSiteId || siteId || 'proj_default')}&upgraded=pro`, req.url)
      );
    }
  } catch (err) {
    console.error('[KoraPay Verify Callback Error]:', err);
  }

  return NextResponse.redirect(new URL(`/studio?projectId=${encodeURIComponent(siteId || 'proj_default')}`, req.url));
}
