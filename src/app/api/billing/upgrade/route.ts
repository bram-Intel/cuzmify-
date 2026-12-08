import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { PRO_PRICING, verifySiteActivationCode } from '@/lib/billing';
import { sendProUpgradeEmail } from '@/lib/email';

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

async function fulfillProUpgrade(opts: {
  reference: string;
  siteId?: string | null;
  userId?: string | null;
  cycle?: string | null;
}): Promise<string | null> {
  const existingPay = await prisma.paymentRecord.findUnique({
    where: { reference: opts.reference },
    select: { id: true, userId: true, siteId: true, status: true },
  });

  const resolvedSiteId = opts.siteId || existingPay?.siteId || null;
  const resolvedUserId = opts.userId || existingPay?.userId || null;

  const updatedPay = await prisma.paymentRecord.updateMany({
    where: { reference: opts.reference, status: { not: 'success' } },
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
            planLabel: opts.cycle === 'monthly' ? 'Cuzmify Pro (Monthly)' : 'Cuzmify Pro (Annual)',
          }),
          new Promise<void>((resolve) => {
            tid = setTimeout(resolve, 4500);
          }),
        ]);
      } catch (mailErr) {
        console.warn('[Kora Upgrade] Pro welcome email warning:', mailErr);
      } finally {
        if (tid) clearTimeout(tid);
      }
    }
  }

  return resolvedSiteId;
}

/**
 * POST /api/billing/upgrade
 * Mode A (`action: 'kora'` | `'checkout'` | `'paystack'`): Initializes a KoraPay checkout session when `KORAPAY_SECRET_KEY` is configured.
 * Mode B (`action: 'code'`): Verifies a Founder Pro Activation Code (for bank-transfer / concierge upgrades) and unlocks Pro immediately.
 */
export async function POST(req: Request) {
  try {
    const user = await resolveSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
    }

    const body = await req.json();
    const { siteId, cycle = 'annual', action = 'kora', activationCode = '' } = body;

    let site =
      siteId && siteId !== 'proj_default'
        ? await prisma.site.findUnique({ where: { id: siteId } })
        : await prisma.site.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' } });

    if (!site || site.userId !== user.id) {
      return NextResponse.json({ error: 'Save your website first before upgrading.' }, { status: 400 });
    }

    // Mode B: Instant Pro Activation Code (for Direct Bank Transfer / Concierge customers)
    if (action === 'code') {
      if (!activationCode || !verifySiteActivationCode(site.id, activationCode)) {
        return NextResponse.json(
          { error: 'Invalid activation code for this site. Check the code sent after transfer confirmation.' },
          { status: 400 }
        );
      }

      const ref = `manual_${site.id}_${Date.now()}`;
      await prisma.$transaction([
        prisma.site.update({ where: { id: site.id }, data: { plan: 'pro' } }),
        prisma.user.update({ where: { id: user.id }, data: { plan: 'pro' } }),
        prisma.paymentRecord.create({
          data: {
            userId: user.id,
            siteId: site.id,
            reference: ref,
            provider: 'manual_transfer',
            amountMinor: PRO_PRICING.NGN.annual.amountMinor,
            currency: 'NGN',
            plan: 'pro',
            status: 'success',
          },
        }),
      ]);

      return NextResponse.json({
        success: true,
        plan: 'pro',
        message: 'Cuzmify Pro activated! Custom domain unlocked and footer badge removed.',
      });
    }

    // Mode A: Automated KoraPay Checkout
    const koraSecret = getKoraSecretKey();
    if (!koraSecret) {
      return NextResponse.json(
        {
          gatewayConfigured: false,
          paystackConfigured: false,
          siteId: site.id,
          message: 'Online payment gateway is being finalized. Use Direct Bank Transfer / Activation Code below for instant Pro unlock.',
        },
        { status: 200 }
      );
    }

    // KoraPay merchant account is enabled for NGN channels (Card & Bank Transfer)
    const billingCurr = 'NGN' as const;
    const billingCycle = cycle === 'monthly' ? 'monthly' : 'annual';
    const priceInfo = PRO_PRICING[billingCurr][billingCycle];
    const origin = (process.env.NEXT_PUBLIC_APP_URL || '').trim() || new URL(req.url).origin;
    const reference = `czk_${site.id.slice(-8)}_${Date.now()}`;

    const koraRes = await fetch(`${KORAPAY_API_BASE}/charges/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${koraSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: priceInfo.amountMajor,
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
        amountMinor: priceInfo.amountMinor,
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
      const resolvedSiteId = await fulfillProUpgrade({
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
