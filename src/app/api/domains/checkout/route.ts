import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import {
  computeCuzmifyDomainPrice,
  fulfillDomainOrderPayment,
  getDomainPricingConfig,
  isNigerianTldDomain,
  normalizeDomainInput,
  searchVercelRegistrarDomains,
  type RegistrantContactInfo,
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
 * POST /api/domains/checkout
 * Re-verifies live availability & exact wholesale quote via Vercel Registrar Search,
 * locks a DomainOrder in Prisma, and initializes KoraPay NGN checkout.
 */
export async function POST(req: Request) {
  try {
    const user = await resolveSessionUser();
    if (!user) {
      return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
    }

    const body = await req.json();
    const domain = normalizeDomainInput(body?.domain || '');
    const siteId = String(body?.siteId || '').trim();
    const rawContact = (body?.contact || {}) as Partial<RegistrantContactInfo>;

    if (!domain || !domain.includes('.') || domain.endsWith('.cuzmify.com') || domain.endsWith('.vercel.app')) {
      return NextResponse.json({ error: 'Please choose a valid domain name.' }, { status: 400 });
    }
    if (isNigerianTldDomain(domain)) {
      return NextResponse.json(
        {
          error:
            '.ng / .com.ng domains are registered through NiRA registrars (e.g. QServers or Whogohost). Buy it there and connect it here via "Connect Existing Domain" in 60 seconds!',
        },
        { status: 400 }
      );
    }

    const site =
      siteId && siteId !== 'proj_default'
        ? await prisma.site.findUnique({ where: { id: siteId } })
        : await prisma.site.findFirst({ where: { userId: user.id }, orderBy: { updatedAt: 'desc' } });

    if (!site || site.userId !== user.id) {
      return NextResponse.json(
        { error: 'Save your website first before buying a custom domain.' },
        { status: 400 }
      );
    }

    // Validate ICANN registrant contact fields
    const contact: RegistrantContactInfo = {
      firstName: String(rawContact.firstName || user.name?.split(' ')[0] || '').trim().slice(0, 60),
      lastName: String(rawContact.lastName || user.name?.split(' ').slice(1).join(' ') || '').trim().slice(0, 60),
      email: String(rawContact.email || user.email || '').trim().slice(0, 120),
      phone: String(rawContact.phone || '').trim().slice(0, 30),
      address1: String(rawContact.address1 || '').trim().slice(0, 120),
      city: String(rawContact.city || '').trim().slice(0, 60),
      state: String(rawContact.state || '').trim().slice(0, 60),
      zip: String(rawContact.zip || '100001').trim().slice(0, 20),
      country: String(rawContact.country || 'NG').trim().toUpperCase().slice(0, 2),
    };

    if (!contact.firstName || !contact.lastName || !contact.email || !contact.phone || !contact.address1 || !contact.city) {
      return NextResponse.json(
        { error: 'Please fill in your full name, email, phone, street address, and city for ICANN domain registration.' },
        { status: 400 }
      );
    }

    // Fresh real-time quote & availability lock (prevents stale/tampered prices)
    const liveQuotes = await searchVercelRegistrarDomains([domain]);
    const quote = liveQuotes.find((q) => q.domain === domain);
    if (!quote || !quote.available || !quote.wholesaleUsd) {
      return NextResponse.json(
        { error: `${domain} is no longer available. Please search for another name.` },
        { status: 409 }
      );
    }

    const cfg = getDomainPricingConfig();
    const computed = computeCuzmifyDomainPrice(quote.wholesaleUsd, null, cfg);

    const koraSecret = getKoraSecretKey();
    if (!koraSecret) {
      return NextResponse.json(
        { error: 'Online checkout gateway is not configured yet. Please contact support.' },
        { status: 503 }
      );
    }

    const reference = `czdom_${site.id.slice(-8)}_${Date.now()}`;
    const origin = (process.env.NEXT_PUBLIC_APP_URL || '').trim() || new URL(req.url).origin;

    const koraRes = await fetch(`${KORAPAY_API_BASE}/charges/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${koraSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: computed.retailNgn,
        currency: 'NGN',
        reference,
        narration: `Domain Registration (1 yr): ${domain}`.slice(0, 100),
        redirect_url: `${origin}/api/domains/checkout?siteId=${encodeURIComponent(site.id)}&reference=${encodeURIComponent(reference)}`,
        notification_url: `${origin}/api/billing/kora/webhook`,
        customer: {
          name: `${contact.firstName} ${contact.lastName}`.trim(),
          email: contact.email,
        },
        metadata: {
          orderType: 'domain_purchase',
          domain,
          userId: user.id,
          siteId: site.id,
        },
      }),
    });

    const koraData = await koraRes.json().catch(() => null);
    const checkoutUrl = koraData?.data?.checkout_url;
    if (!koraRes.ok || !koraData?.status || !checkoutUrl) {
      console.error('[Domain KoraPay Init Error]:', koraRes.status, koraData);
      return NextResponse.json(
        { error: koraData?.message || 'Could not initialize domain payment. Please try again.' },
        { status: 502 }
      );
    }

    await prisma.domainOrder.create({
      data: {
        userId: user.id,
        siteId: site.id,
        domain,
        years: quote.years || 1,
        reference,
        provider: 'korapay',
        wholesaleUsd: computed.wholesaleUsd,
        markupUsd: computed.markupUsd,
        fxRateNgn: computed.fxRateNgn,
        chargedNgnMajor: computed.retailNgn,
        currency: 'NGN',
        renewalUsd: computed.renewalUsd,
        registrantJson: JSON.stringify(contact),
        status: 'pending_payment',
      },
    });

    return NextResponse.json({
      success: true,
      reference,
      domain,
      chargedNgn: computed.retailNgn,
      authorizationUrl: checkoutUrl,
    });
  } catch (err: any) {
    console.error('[POST /api/domains/checkout Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to start domain checkout.' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/domains/checkout?siteId=...&reference=...
 * KoraPay return URL: verifies payment status, triggers idempotent Vercel Registrar provisioning,
 * and redirects the user cleanly back to Studio with status query params.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const reference = String(searchParams.get('reference') || searchParams.get('trxref') || '').trim();
  const siteId = String(searchParams.get('siteId') || '').trim();
  const origin = (process.env.NEXT_PUBLIC_APP_URL || '').trim() || new URL(req.url).origin;

  const fallbackRedirect = `${origin}/studio${siteId ? `?siteId=${encodeURIComponent(siteId)}` : ''}`;
  if (!reference) {
    return NextResponse.redirect(fallbackRedirect);
  }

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
        const result = await fulfillDomainOrderPayment(reference);
        const dest = `${origin}/studio?projectId=${encodeURIComponent(result.siteId || siteId)}&tab=payments&domainStatus=${encodeURIComponent(result.status || 'active')}&domain=${encodeURIComponent(result.domain || '')}`;
        return NextResponse.redirect(dest);
      }
    }
  } catch (err) {
    console.error('[GET /api/domains/checkout Verify Error]:', err);
  }

  return NextResponse.redirect(`${fallbackRedirect}${fallbackRedirect.includes('?') ? '&' : '?'}domainStatus=pending`);
}
