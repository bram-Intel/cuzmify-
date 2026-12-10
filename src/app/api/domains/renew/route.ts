import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import {
  computeDaysUntilExpiry,
  fetchDomainRenewalQuote,
  fulfillDomainRenewalPayment,
  normalizeDomainInput,
} from '@/lib/domain-registrar';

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
 * POST /api/domains/renew
 * Zero-friction 1-click renewal checkout for an active Cuzmify-registered domain.
 * Re-quotes live Vercel Registrar renewal pricing + applies Cuzmify FX/markup,
 * creates a `czren_*` renewal DomainOrder, and initializes KoraPay NGN checkout.
 */
export async function POST(req: Request) {
  try {
    const user = await resolveSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const siteId = String(body?.siteId || '').trim();
    const requestedDomain = normalizeDomainInput(body?.domain || '');

    const site =
      siteId && siteId !== 'proj_default'
        ? await prisma.site.findUnique({ where: { id: siteId } })
        : await prisma.site.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' } });

    if (!site || site.userId !== user.id) {
      return NextResponse.json({ error: 'Website not found.' }, { status: 404 });
    }

    const activeOrder = await prisma.domainOrder.findFirst({
      where: {
        userId: user.id,
        siteId: site.id,
        status: 'active',
        ...(requestedDomain ? { domain: requestedDomain } : {}),
      },
      orderBy: { expiresAt: 'desc' },
    });

    if (!activeOrder) {
      return NextResponse.json(
        {
          error:
            'No active Cuzmify-purchased domain found for this site. Domains bought on external registrars (like Namecheap or QServers) are renewed directly with that registrar.',
        },
        { status: 404 }
      );
    }

    const quote = await fetchDomainRenewalQuote(
      activeOrder.domain,
      activeOrder.renewalUsd || activeOrder.wholesaleUsd
    );

    if (!quote) {
      return NextResponse.json(
        { error: 'Unable to fetch live renewal pricing right now. Please try again in a moment.' },
        { status: 502 }
      );
    }

    const koraSecret = getKoraSecretKey();
    if (!koraSecret) {
      return NextResponse.json(
        { error: 'Online checkout gateway is not configured yet. Please contact support.' },
        { status: 503 }
      );
    }

    const reference = `czren_${site.id.slice(-8)}_${Date.now()}`;
    const origin = (process.env.NEXT_PUBLIC_APP_URL || '').trim() || new URL(req.url).origin;

    const koraRes = await fetch(`${KORAPAY_API_BASE}/charges/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${koraSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: quote.retailNgn,
        currency: 'NGN',
        reference,
        narration: `Domain Renewal (1 yr): ${activeOrder.domain}`.slice(0, 100),
        redirect_url: `${origin}/api/domains/renew?siteId=${encodeURIComponent(site.id)}&reference=${encodeURIComponent(reference)}`,
        notification_url: `${origin}/api/billing/kora/webhook`,
        customer: {
          name: user.name || site.name || 'Cuzmify Creator',
          email: user.email || 'support@cuzmify.com',
        },
        metadata: {
          orderType: 'domain_renewal',
          domain: activeOrder.domain,
          userId: user.id,
          siteId: site.id,
        },
      }),
    });

    const koraData = await koraRes.json().catch(() => null);
    const checkoutUrl = koraData?.data?.checkout_url;
    if (!koraRes.ok || !koraData?.status || !checkoutUrl) {
      console.error('[Domain Renewal KoraPay Init Error]:', koraRes.status, koraData);
      return NextResponse.json(
        { error: koraData?.message || 'Could not initialize domain renewal payment. Please try again.' },
        { status: 502 }
      );
    }

    await prisma.domainOrder.create({
      data: {
        userId: user.id,
        siteId: site.id,
        domain: activeOrder.domain,
        orderType: 'renewal',
        years: 1,
        reference,
        provider: 'korapay',
        wholesaleUsd: quote.wholesaleUsd,
        markupUsd: quote.markupUsd,
        fxRateNgn: quote.fxRateNgn,
        chargedNgnMajor: quote.retailNgn,
        currency: 'NGN',
        renewalUsd: quote.renewalUsd,
        registrantJson: activeOrder.registrantJson,
        expiresAt: activeOrder.expiresAt,
        status: 'pending_payment',
      },
    });

    return NextResponse.json({
      success: true,
      reference,
      domain: activeOrder.domain,
      chargedNgn: quote.retailNgn,
      authorizationUrl: checkoutUrl,
    });
  } catch (err: any) {
    console.error('[POST /api/domains/renew Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to start domain renewal checkout.' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/domains/renew
 * 1) KoraPay return URL (?reference=czren_...&siteId=...): verifies payment, fulfills renewal, redirects to Studio.
 * 2) Authenticated quote lookup (?siteId=...&domain=...): returns fresh renewal quote & days remaining.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const reference = String(searchParams.get('reference') || searchParams.get('trxref') || '').trim();
  const siteId = String(searchParams.get('siteId') || '').trim();
  const origin = (process.env.NEXT_PUBLIC_APP_URL || '').trim() || new URL(req.url).origin;

  // Mode 1: KoraPay payment callback redirect
  if (reference) {
    const fallbackRedirect = `${origin}/studio?${siteId ? `projectId=${encodeURIComponent(siteId)}&` : ''}tab=payments`;
    try {
      const koraSecret = getKoraSecretKey();
      if (koraSecret) {
        const verifyRes = await fetch(
          `${KORAPAY_API_BASE}/charges/${encodeURIComponent(reference)}`,
          {
            headers: { Authorization: `Bearer ${koraSecret}` },
            cache: 'no-store',
          }
        );
        const verifyData = await verifyRes.json().catch(() => null);
        const status = String(verifyData?.data?.status || '').toLowerCase();
        if (verifyRes.ok && status === 'success') {
          const result = await fulfillDomainRenewalPayment(reference);
          const destStatus = result.status === 'active' ? 'renewed' : result.status || 'pending';
          const dest = `${origin}/studio?projectId=${encodeURIComponent(result.siteId || siteId)}&tab=payments&domainStatus=${encodeURIComponent(destStatus)}&domain=${encodeURIComponent(result.domain || '')}`;
          return NextResponse.redirect(dest);
        }
      }
    } catch (err) {
      console.error('[GET /api/domains/renew Verify Error]:', err);
    }

    return NextResponse.redirect(`${fallbackRedirect}&domainStatus=pending`);
  }

  // Mode 2: Live renewal quote lookup for Studio UI
  const user = await resolveSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const requestedDomain = normalizeDomainInput(searchParams.get('domain') || '');
  const activeOrder = await prisma.domainOrder.findFirst({
    where: {
      userId: user.id,
      ...(siteId && siteId !== 'proj_default' ? { siteId } : {}),
      ...(requestedDomain ? { domain: requestedDomain } : {}),
      status: 'active',
    },
    orderBy: { expiresAt: 'desc' },
  });

  if (!activeOrder) {
    return NextResponse.json({ activeDomain: null });
  }

  const quote = await fetchDomainRenewalQuote(
    activeOrder.domain,
    activeOrder.renewalUsd || activeOrder.wholesaleUsd
  );
  const daysLeft = activeOrder.expiresAt ? computeDaysUntilExpiry(activeOrder.expiresAt) : null;

  return NextResponse.json({
    activeDomain: {
      orderId: activeOrder.id,
      domain: activeOrder.domain,
      expiresAt: activeOrder.expiresAt?.toISOString() || null,
      daysLeft,
      renewalNgn: quote?.retailNgn ?? activeOrder.chargedNgnMajor,
      wholesaleUsd: quote?.wholesaleUsd ?? activeOrder.renewalUsd ?? activeOrder.wholesaleUsd,
    },
  });
}
